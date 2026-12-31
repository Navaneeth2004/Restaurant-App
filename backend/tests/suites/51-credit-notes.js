'use strict';
/** Suite: credit notes (a refund after a bill was closed): their own number series, approvals, partial refunds, the bill log and the GST returns */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[credit notes]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '51');
  const A = X.A;
  const [a, b] = (await A.get('/api/menu')).data;
  const line = (m, quantity) => ({ menu_item_id: m.id, name: m.name, price: m.price, quantity, note: '' });
  const day = new Date().toISOString().slice(0, 10);
  const tz = `from=${day}&to=${day}&tz_offset_min=0`;
  const money = (n) => Math.round(n * 100) / 100;

  await A.post('/api/staff', { name: 'Priya', pin: '5826', role: 'supervisor', admin_pin: X.pin });
  await A.post('/api/staff', { name: 'Wally', pin: '7391', role: 'waiter', admin_pin: X.pin });
  const sell = async (table, close = {}) => {
    const o = (await A.post('/api/orders', { table_id: table, items: [line(a, 2), line(b, 1)] })).data;
    await A.patch(`/api/orders/${o.id}/close`, { payment_method: 'cash', ...close });
    return o.id;
  };
  const credit = (id, body) => A.post(`/api/orders/${id}/credit-note`, body);

  // an open bill has nothing to credit
  const open = (await A.post('/api/orders', { table_id: 'T3', items: [line(a, 1)] })).data;
  r = await A.get(`/api/orders/${open.id}/credit-notes`);
  check('a bill that is still open cannot be credited', r.status === 404, r);
  await A.patch(`/api/orders/${open.id}/cancel`);

  const id = await sell('T2');
  r = await A.get(`/api/orders/${id}/credit-notes`);
  const lines = r.data.items;
  const history = async () => (await A.get('/api/reports/history?tz_offset_min=0&limit=1000')).data;
  const billTotal = (await history()).find(o => o.id === id).bill.total;
  check('a closed bill lists what can still be refunded', r.status === 200 && r.data.credit_allowed === true && lines.length === 2 && lines.every(l => l.left === l.quantity) && r.data.notes.length === 0, r.data);
  const la = lines.find(l => l.name === a.name), lb = lines.find(l => l.name === b.name);

  r = await credit(id, { items: [{ item_id: la.id, quantity: 1 }], refund_method: 'cash', pin: X.pin });
  check('a credit note needs a reason', r.status === 400, r);
  r = await credit(id, { items: [{ item_id: la.id, quantity: 1 }], reason: 'Cold food', refund_method: 'bitcoin', pin: X.pin });
  check('and a known way the money was returned', r.status === 400, r);
  r = await credit(id, { items: [], reason: 'Cold food', refund_method: 'cash', pin: X.pin });
  check('and something to refund', r.status === 400, r);
  r = await credit(id, { items: [{ item_id: la.id, quantity: 1 }], reason: 'Cold food', refund_method: 'cash', pin: '7391' });
  check('a waiter cannot approve it', r.status === 403, r);
  r = await credit(id, { items: [{ item_id: la.id, quantity: 1 }], reason: 'Cold food', refund_method: 'cash' });
  check('and a PIN is required', r.status === 403, r);
  r = await credit(id, { items: [{ item_id: la.id, quantity: 3 }], reason: 'Cold food', refund_method: 'cash', pin: X.pin });
  check('more than was sold cannot be refunded', r.status === 400, r);
  r = await credit(id, { items: [{ item_id: 999999, quantity: 1 }], reason: 'Cold food', refund_method: 'cash', pin: X.pin });
  check('an item that is not on the bill is refused', r.status === 400, r);

  r = await credit(id, { items: [{ item_id: la.id, quantity: 1 }], reason: 'Cold food', refund_method: 'upi', pin: X.pin });
  const n1 = r.data;
  check('an admin issues a credit note with the first number of its own series', r.status === 201 && n1.label === 'CN-000001' && n1.reason === 'Cold food' && n1.refund_method === 'upi' && n1.approved_by, r);
  check('it points at the invoice and its figures add up', n1.invoice_no > 0 && n1.total > 0 && money(n1.taxable + n1.non_gst + n1.tax) === n1.total && money(n1.cgst + n1.sgst) === n1.tax, n1);

  r = await A.get(`/api/orders/${id}/credit-notes`);
  check('the visit now shows what is left to refund', r.data.notes.length === 1 && r.data.items.find(l => l.id === la.id).left === 1 && r.data.items.find(l => l.id === lb.id).left === 1, r.data);
  r = await credit(id, { items: [{ item_id: la.id, quantity: 2 }], reason: 'Again', refund_method: 'cash', pin: X.pin });
  check('only what is left can be refunded next', r.status === 400, r);

  r = await credit(id, { items: [{ item_id: la.id, quantity: 1 }, { item_id: lb.id, quantity: 1 }], reason: 'Guest left angry', refund_method: 'cash', pin: X.pin });
  const n2 = r.data;
  check('the second note gets the next number', r.status === 201 && n2.label === 'CN-000002', r);
  check('the notes of a bill add up to exactly the bill', money(n1.total + n2.total) === billTotal, { billTotal, n1: n1.total, n2: n2.total });
  r = await credit(id, { items: [{ item_id: lb.id, quantity: 1 }], reason: 'Again', refund_method: 'cash', pin: X.pin });
  check('once everything is refunded nothing is left', r.status === 400, r);

  r = await A.get(`/api/orders/${id}/events`);
  check('each note is in the bill log with who approved and why', r.data.filter(e => e.kind === 'credit_note').length === 2 && r.data.some(e => e.kind === 'credit_note' && e.reason === 'Guest left angry' && e.approved_by && e.detail.label === 'CN-000002'), r.data);
  check('the bill itself is untouched', (await history()).find(o => o.id === id).bill.total === billTotal);

  // a supervisor is held to the owner's limit, measured on the whole bill
  const id2 = await sell('T4');
  const l2 = (await A.get(`/api/orders/${id2}/credit-notes`)).data.items;
  r = await credit(id2, { items: l2.map(l => ({ item_id: l.id, quantity: l.quantity })), reason: 'Whole bill', refund_method: 'cash', pin: '5826' });
  check('a supervisor cannot refund a whole bill', r.status === 403 && r.data.code === 'admin_required', r);
  await A.put('/api/settings', { supervisor_discount_cap: '100' });
  r = await credit(id2, { items: [{ item_id: l2[0].id, quantity: 1 }], reason: 'One dish', refund_method: 'cash', pin: '5826' });
  check('with a higher limit the supervisor can approve it, and is named', r.status === 201 && r.data.approved_by === 'Priya', r);
  await A.put('/api/settings', { supervisor_discount_cap: '20' });

  // the returns
  r = await A.get(`/api/export/gst/gstr1?${tz}`);
  const j = r.data;
  const docs = j.doc_issue.doc_det.find(d => d.doc_num === 5);
  check('GSTR-1 lists the credit notes as their own document series', r.status === 200 && docs && docs.docs[0].from === 'CN-000001' && docs.docs[0].to === 'CN-000003' && docs.docs[0].net_issue === 3, j.doc_issue);
  const credited = money(n1.taxable + n2.taxable);
  const sold = j.b2cs.reduce((s, x) => s + x.txval, 0);
  check('the refunded value comes out of the day\'s supplies', money(sold) > 0 && j.gt < money(billTotal * 2), { b2cs: j.b2cs, gt: j.gt, credited });
  r = await A.get(`/api/export/gst/gstr1/preview?${tz}`);
  check('the preview shows the credit notes and nets them off', r.data.credit_notes.count === 3 && r.data.credit_notes.total_incl_tax > billTotal, r.data);
  r = await A.get(`/api/export/gst/gstr3b?${tz}`);
  check('GSTR-3B is net of the credit notes', r.status === 200 && r.data.outward_taxable.total_incl_tax < money(billTotal * 2) && r.data.outward_taxable.total_incl_tax > 0, r.data);

  // a bill to a registered customer: the note goes to cdnr under that GSTIN
  const id3 = await sell('T5', { customer_gstin: '32ABCDE1234F1Z5' });
  const l3 = (await A.get(`/api/orders/${id3}/credit-notes`)).data.items;
  r = await credit(id3, { items: [{ item_id: l3[0].id, quantity: 1 }], reason: 'Wrong item', refund_method: 'card', pin: X.pin });
  check('a note on a bill with a customer GSTIN is issued', r.status === 201 && r.data.customer_gstin === '32ABCDE1234F1Z5', r);
  r = await A.get(`/api/export/gst/gstr1?${tz}`);
  const nt = (r.data.cdnr[0] || { nt: [] }).nt[0];
  check('GSTR-1 reports it under cdnr with the original invoice', r.data.cdnr.length === 1 && r.data.cdnr[0].ctin === '32ABCDE1234F1Z5' && nt.ntty === 'C' && nt.nt_num.startsWith('CN-') && /^INV-/.test(nt.inum) && nt.val > 0 && nt.itms.length >= 1, r.data.cdnr);
  // the sales figures take refunds back out, on the day the credit note was issued
  const q = 'tz_offset_min=0';
  const todayNow = async () => (await A.get(`/api/reports/today?${q}`)).data;
  const chartToday = async () => (await A.get(`/api/reports/revenue?${q}`)).data.find(d => d.day === day);
  const adv = async () => (await A.get(`/api/reports/advanced?${q}&from=${day}&to=${day}`)).data;
  const d0 = await todayNow(), c0 = await chartToday(), a0 = await adv();
  r = await credit(id3, { items: [{ item_id: l3[1].id, quantity: 1 }], reason: 'Too salty', refund_method: 'card', pin: X.pin });
  const back = money(r.data.taxable + r.data.non_gst);
  const d1 = await todayNow(), c1 = await chartToday(), a1 = await adv();
  check('the dashboard takes a new refund off today\'s revenue and counts it', money(d0.revenue - d1.revenue) === back && d1.refunds.count === d0.refunds.count + 1, { d0, d1, back });
  check('the revenue chart takes it off that day', money(c0.revenue - c1.revenue) === back, { c0, c1, back });
  check('analytics takes it off the period and its average bill', money(a0.current.revenue - a1.current.revenue) === back && a1.current.refunds === money(a0.current.refunds + back), { a0: a0.current, a1: a1.current });
  const card = (d) => (d.paymentBreakdown.find(p => p.payment_method === 'card') || { total: 0 }).total;
  check('the card line of the payments is reduced, not the cash line', money(card(d0) - card(d1)) === back, { d0: d0.paymentBreakdown, d1: d1.paymentBreakdown });
  const shown = (await history()).find(o => o.id === id);
  check('History shows how much of a visit was refunded', shown.bill.credited === money(n1.total + n2.total) && (await history()).find(o => o.id === id3).bill.credited > 0, shown.bill);
};
