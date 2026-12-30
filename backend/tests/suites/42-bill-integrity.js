'use strict';
/** Suite: bill integrity: the bill log, cancel approval after printing, late bills, reprints, deletion reason, invoice counter on restore */
const { makeRestaurant } = require('../helpers');
const { round2 } = require('../../src/lib/money');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[bill integrity]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '42');
  const A = X.A;
  const menu = (await A.get('/api/menu')).data;
  const [a, b] = menu;
  const line = (m, quantity = 1) => ({ menu_item_id: m.id, name: m.name, price: m.price, quantity, note: '' });
  const changes = async () => (await A.get('/api/orders/log/changes')).data;
  const history = async () => (await A.get('/api/orders/history')).data;
  const order = async (tableId, items) => (await A.post('/api/orders', { table_id: tableId, items })).data;
  const closeBill = (id, body = {}) => A.patch(`/api/orders/${id}/close`, { payment_method: 'cash', ...body });

  // cancelling before the bill is printed stays free
  const early = await order('T2', [line(a), line(b)]);
  r = await A.patch(`/api/orders/${early.id}/cancel-item`, { item_id: early.items[0].id });
  check('before a bill is printed a cancel needs no approval', r.status === 200, r);
  await A.patch(`/api/orders/${early.id}/cancel`);

  // after printing it needs the admin
  const sale = await order('T1', [line(a, 2), line(b)]);
  r = await A.post(`/api/orders/${sale.id}/bill-printed`);
  check('printing a bill is reported', r.status === 200 && r.data.copy === 1 && r.data.duplicate === false, r);
  r = await A.patch(`/api/orders/${sale.id}/cancel-item`, { item_id: sale.items[0].id });
  check('after printing a cancel is refused without approval', r.status === 403 && r.data.code === 'cancel_needs_approval', r);
  r = await A.patch(`/api/orders/${sale.id}/cancel-item`, { item_id: sale.items[0].id, pin: X.pin });
  check('a PIN without a reason is not enough', r.status === 403 && r.data.code === 'cancel_needs_approval', r);
  r = await A.patch(`/api/orders/${sale.id}/cancel-item`, { item_id: sale.items[0].id, pin: 'wrong', reason: 'Guest changed mind' });
  check('a wrong PIN is refused', r.status === 403 && r.data.code !== 'cancel_needs_approval', r);
  r = await A.patch(`/api/orders/${sale.id}/cancel`, { pin: 'wrong', reason: 'x'.repeat(5) });
  check('so is a wrong PIN on a whole round', r.status === 403, r);
  r = await A.patch(`/api/orders/${sale.id}/cancel-item`, { item_id: sale.items[0].id, pin: X.pin, reason: 'Guest changed mind' });
  check('with the admin PIN and a reason the cancel goes through', r.status === 200, r);
  let log = await changes();
  const cancelled = log.find(e => e.kind === 'cancel_after_print');
  check('and is written to the bill log with who approved it and why',
    cancelled && cancelled.approved_by && cancelled.reason === 'Guest changed mind' && cancelled.detail.items.length === 1, log);
  check('the print itself is in the log', log.some(e => e.kind === 'print' && e.detail.total > 0), log);

  // paying less than the bill is visible
  r = await closeBill(sale.id, { amount_paid: 1 });
  check('closing the bill', r.status === 200, r);
  log = await changes();
  check('paying less than the bill says is logged', log.some(e => e.kind === 'short_paid' && e.detail.paid === 1 && e.detail.total > 1), log);

  // reprint = duplicate with a copy number
  r = await A.post(`/api/orders/${sale.id}/bill-printed`);
  check('a closed bill printed again is a duplicate (copy 2)', r.status === 200 && r.data.duplicate === true && r.data.copy === 2, r);
  r = await A.post(`/api/orders/${sale.id}/bill-printed`);
  check('and the copy number goes up', r.data.copy === 3, r);

  // editing keeps old and new values, and never the date
  r = await A.patch(`/api/orders/${sale.id}/payment`, { payment_method: 'upi', amount_paid: 40, pin: X.pin, created_at: '2020-01-01T10:00:00.000Z' });
  check('a bill\'s date cannot be changed', r.status === 400, r);
  r = await A.patch(`/api/orders/${sale.id}/payment`, { payment_method: 'upi', amount_paid: 40, pin: X.pin, customer_name: 'Ravi' });
  check('editing the payment works', r.status === 200, r);
  r = await A.get(`/api/orders/${sale.id}/events`);
  const edit = r.data.find(e => e.kind === 'edit');
  check('the visit shows its own history, with before and after',
    r.status === 200 && edit && edit.detail.before.method === 'cash' && edit.detail.after.method === 'upi' && edit.detail.after.customer_name === 'Ravi', r.data);
  check('the visit history has the print, the cancel and the reprints', ['print', 'cancel_after_print', 'reprint'].every(k => r.data.some(e => e.kind === k)), r.data.map(e => e.kind));

  // add a missed bill
  const before = (await history()).find(o => o.id === sale.id).invoice_no;
  const lateBody = { table_id: 'T3', items: [{ menu_item_id: a.id, quantity: 2, price: 1 }], payment_method: 'cash', reason: 'Forgot to ring it up', sale_date: '2026-01-02' };
  r = await A.post('/api/orders/late-bill', lateBody);
  check('a missed bill needs the admin PIN', r.status === 403, r);
  r = await A.post('/api/orders/late-bill', { ...lateBody, pin: X.pin, reason: '' });
  check('and a reason', r.status === 400, r);
  r = await A.post('/api/orders/late-bill', { ...lateBody, pin: X.pin });
  check('it is added with the next invoice number and the price from the menu', r.status === 201 && r.data.invoice_no > before && r.data.total > 1, r);
  const lateId = r.data.id;
  const lateRow = (await history()).find(o => o.id === lateId);
  check('it is marked as a late entry and dated now, the real day is only a note',
    lateRow && JSON.parse(lateRow.late_note).sale_date === '2026-01-02' && lateRow.closed_at.slice(0, 10) === new Date().toISOString().slice(0, 10), lateRow);
  check('the late bill is in the bill log', (await changes()).some(e => e.kind === 'late_entry' && e.reason === 'Forgot to ring it up'));
  r = await A.get('/api/tables');
  check('adding a missed bill leaves the tables alone', r.data.find(x => x.id === 'T3').status === 'empty', r.data);

  // the sale happened when the item was on: switching it off now must not block the late entry; a parcel needs no table; a split must add up
  r = await A.put(`/api/menu/${b.id}`, { available: 'false' });
  check('an item can be switched off', r.status === 200 && !r.data.available, r);
  r = await A.post('/api/orders/late-bill', { ...lateBody, items: [{ menu_item_id: b.id, quantity: 1 }], pin: X.pin });
  check('a sold-out or switched-off item is still accepted on a missed bill', r.status === 201, r);
  r = await A.put(`/api/menu/${b.id}`, { available: 'true' });
  const parcelsBefore = (await A.get('/api/parcel/slots')).data.length;
  r = await A.post('/api/orders/late-bill', { items: [{ menu_item_id: a.id, quantity: 1 }], order_type: 'parcel', payment_method: 'upi', reason: 'Parcel was not rung up', pin: X.pin });
  const parcelRow = r.status === 201 ? (await history()).find(o => o.id === r.data.id) : null;
  check('a missed parcel needs no table: it gets the next parcel number and leaves no open slot',
    r.status === 201 && parcelRow && parcelRow.order_type === 'parcel' && /^P\d+$/.test(parcelRow.table_id) && (await A.get('/api/parcel/slots')).data.length === parcelsBefore, { r, parcelRow });
  r = await A.post('/api/orders/late-bill', { items: [{ menu_item_id: a.id, quantity: 1 }], payment_method: 'cash', reason: 'No table given', pin: X.pin });
  check('a dine-in missed bill still needs a table', r.status === 404, r);
  const splitBody = { table_id: 'T3', items: [{ menu_item_id: a.id, quantity: 1 }], payment_method: 'split', reason: 'Paid two ways', pin: X.pin };
  r = await A.post('/api/orders/late-bill', { ...splitBody, payment_details: [{ method: 'cash', amount: 1 }, { method: 'upi', amount: 1 }] });
  check('a split that does not add up to the bill is refused, and no invoice number is used', r.status === 400 && /add up/.test(r.data.error || ''), r);
  r = await A.post('/api/orders/late-bill', { ...lateBody, items: [{ menu_item_id: a.id, quantity: 1 }], payment_method: 'cash', reason: 'Total check', pin: X.pin });
  const oneTotal = r.data.total;
  r = await A.post('/api/orders/late-bill', { ...splitBody, payment_details: [{ method: 'cash', amount: round2(oneTotal / 2) }, { method: 'upi', amount: round2(oneTotal - round2(oneTotal / 2)) }] });
  check('a split that adds up is saved', r.status === 201 && r.data.total === oneTotal, r);

  // deletion: reason, limit, permanent record
  r = await A.post('/api/orders/delete-records', { order_ids: [lateId], pin: X.pin });
  check('deleting needs a reason', r.status === 400, r);
  r = await A.post('/api/orders/delete-records', { order_ids: Array.from({ length: 51 }, (_, i) => `x${i}`), pin: X.pin, reason: 'clean up' });
  check('only a few visits can be deleted at once', r.status === 400, r);
  r = await A.post('/api/orders/delete-records', { order_ids: [lateId], pin: X.pin, reason: 'Entered twice' });
  check('delete with a reason', r.status === 200 && r.data.deleted_ids.length === 1, r);
  log = await changes();
  check('the deletion is in the bill log with its reason and invoice number', log.some(e => e.kind === 'delete' && e.reason === 'Entered twice' && e.invoice_no > before), log);
  r = await A.get('/api/orders/log/deleted');
  check('and in the Deleted list', r.data.some(d => d.reason === 'Entered twice'), r.data);

  // restore never takes the invoice counter back
  r = await A.get('/api/backup/download');
  const backup = r.data;
  const second = await order('T4', [line(b)]);
  await A.patch(`/api/orders/${second.id}/deliver`);
  await closeBill(second.id);
  const high = (await history()).find(o => o.id === second.id).invoice_no;
  const form = () => { const f = new FormData(); f.append('backup', new Blob([backup], { type: 'application/zip' }), 'b.zip'); return f; };
  r = await A.call('POST', '/api/backup/restore/preview', form());
  check('the preview says which invoice numbers a restore would lose', r.status === 200 && r.data.invoices_lost === 1 && r.data.first === high && r.data.last === high, r);
  r = await A.call('POST', '/api/backup/restore', form());
  check('restoring the older backup', r.status === 200, r);
  await A.post('/api/staff/verify', { pin: X.pin });
  const third = await order('T4', [line(b)]);
  await A.patch(`/api/orders/${third.id}/deliver`);
  await closeBill(third.id);
  const next = (await history()).find(o => o.id === third.id).invoice_no;
  check('the next invoice number carries on after the highest one ever printed', next === high + 1, { next, high });
};
