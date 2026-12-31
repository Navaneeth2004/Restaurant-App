'use strict';
/** Suite: splitting a table's bill into several bills (own invoice, tax and payment), shared discount, refusals, and the reports that follow */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[split bill]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '53');
  const A = X.A;
  const [a, b] = (await A.get('/api/menu')).data;
  const line = (m, quantity) => ({ menu_item_id: m.id, name: m.name, price: m.price, quantity, note: '' });
  const money = (n) => Math.round(n * 100) / 100;
  const day = new Date().toISOString().slice(0, 10);
  const history = async () => (await A.get('/api/reports/history?tz_offset_min=0&limit=1000')).data;
  const itemsOf = async (id) => (await A.get(`/api/orders/${id}`)).data.items;

  // two rounds on one table, served
  const r1 = (await A.post('/api/orders', { table_id: 'T1', items: [line(a, 2), line(b, 1)] })).data;
  await A.post('/api/orders', { table_id: 'T1', items: [line(b, 1)] });   // the same table: it joins the same round
  const a1 = (await itemsOf(r1.id)).find(i => i.name === a.name), b1 = (await itemsOf(r1.id)).find(i => i.name === b.name);
  const b2 = b1;
  const parts = [{ lines: [{ item_id: a1.id, quantity: 1 }, { item_id: b1.id, quantity: 1 }], payment_method: 'cash' }, { lines: [{ item_id: a1.id, quantity: 1 }, { item_id: b2.id, quantity: 1 }], payment_method: 'upi' }];
  r = await A.post(`/api/orders/${r1.id}/split-close`, { parts });
  check('food still in the kitchen must be served first', r.status === 409 && r.data.code === 'not_served', r);
  await A.patch(`/api/orders/${r1.id}/deliver`);
  r = await A.post(`/api/orders/${r1.id}/split-close`, { parts: [{ lines: [] }, { lines: [] }] });
  check('a split with nothing on its bills is refused', r.status === 400, r);

  r = await A.post(`/api/orders/${r1.id}/split-close`, { parts: [parts[0], { lines: [{ item_id: a1.id, quantity: 1 }], payment_method: 'upi' }] });
  check('every item must be shared out in full', r.status === 400 && /shared out/.test(r.data.error), r);
  r = await A.post(`/api/orders/${r1.id}/split-close`, { parts: [parts[0], { lines: [{ item_id: a1.id, quantity: 2 }, { item_id: b2.id, quantity: 1 }] }] });
  check('and no more than was ordered', r.status === 400, r);
  r = await A.post(`/api/orders/${r1.id}/split-close`, { parts: [parts[0]] });
  check('a split needs at least two bills', r.status === 400, r);

  // a 10% discount, then the split
  r = await A.patch(`/api/orders/${r1.id}/adjust`, { pin: X.pin, reason: 'Regular guests', discount: { type: 'percent', value: 10 } });
  check('a discount is given on the whole table', r.status === 200, r);
  const whole = (await A.get(`/api/orders/${r1.id}/bill`)).data;

  r = await A.post(`/api/orders/${r1.id}/split-close`, { order_ids: [r1.id], parts });
  check('the table is split into two bills, each closed', r.status === 201 && r.data.parts.length === 2, r);
  const [p1, p2] = r.data.parts;
  check('each bill has its own invoice number, in order', p1.invoice_no > 0 && p2.invoice_no === p1.invoice_no + 1, r.data.parts);
  check('and its own payment', p1.payment_method === 'cash' && p2.payment_method === 'upi', r.data.parts);
  check('together they come to the table\'s bill (to within a paisa of rounding per bill)', Math.abs(money(p1.total + p2.total) - whole.total) <= 0.02, { p1: p1.total, p2: p2.total, whole: whole.total });

  r = await A.get('/api/tables');
  check('the table is free again', r.data.find(x => x.id === 'T1').status === 'empty', r.data.find(x => x.id === 'T1'));
  const h = await history();
  const bills = h.filter(o => o.bill && [p1.invoice_no, p2.invoice_no].includes(o.invoice_no));
  check('history shows two bills with the discount shared out', bills.length === 2 && money(bills[0].bill.discount + bills[1].bill.discount) === whole.discount, bills.map(o => o.bill));
  check('each bill holds only its own items', bills.every(o => o.bill.subtotal > 0) && money(bills[0].bill.subtotal + bills[1].bill.subtotal) === whole.subtotal, bills.map(o => o.bill.subtotal));
  r = await A.get(`/api/orders/${p1.order_id}/events`);
  check('the split is in the bill log', r.data.some(e => e.kind === 'split' && e.detail.bills.length === 2), r.data);
  r = await A.get(`/api/export/gst/gstr1/preview?from=${day}&to=${day}&tz_offset_min=0`);
  check('the GST return counts both as invoices', r.data.order_count >= 2, r.data);
  r = await A.post(`/api/orders/${p1.order_id}/split-close`, { parts });
  check('a bill that was closed cannot be split again', r.status === 409 || r.status === 404, r);

  // complimentary and parcels are not split
  const c = (await A.post('/api/orders', { table_id: 'T2', items: [line(a, 2)] })).data;
  await A.patch(`/api/orders/${c.id}/deliver`);
  await A.patch(`/api/orders/${c.id}/adjust`, { pin: X.pin, reason: 'Owner dinner', complimentary: { category: 'owner' } });
  const ci = (await itemsOf(c.id))[0];
  r = await A.post(`/api/orders/${c.id}/split-close`, { parts: [{ lines: [{ item_id: ci.id, quantity: 1 }] }, { lines: [{ item_id: ci.id, quantity: 1 }] }] });
  check('a complimentary bill cannot be split', r.status === 400, r);
  // a part on a customer's account: an admin's PIN, a customer, and its own debt
  const guestA = (await A.post('/api/customers', { name: 'Ravi Kumar', phone: '9876543210' })).data;
  const owed = async () => (await A.get('/api/customers?q=')).data.find(c => c.id === guestA.id).balance;
  const tabs = (await A.post('/api/orders', { table_id: 'T6', items: [line(a, 2)] })).data;
  await A.patch(`/api/orders/${tabs.id}/deliver`);
  const ti = (await itemsOf(tabs.id))[0];
  const duo = (pin, customer_id) => ({ parts: [
    { lines: [{ item_id: ti.id, quantity: 1 }], payment_method: 'account', customer_id },
    { lines: [{ item_id: ti.id, quantity: 1 }], payment_method: 'cash' }], pin });
  r = await A.post(`/api/orders/${tabs.id}/split-close`, duo(undefined, guestA.id));
  check('a split part on account needs an approver\'s PIN', r.status === 403, r);
  r = await A.post(`/api/orders/${tabs.id}/split-close`, duo('7391', guestA.id));
  check('a waiter\'s PIN is not enough', r.status === 403, r);
  r = await A.post(`/api/orders/${tabs.id}/split-close`, duo(X.pin, undefined));
  check('and the part needs a customer', r.status === 400, r);
  check('a refused split changes nothing: the table is still open and nothing is owed', (await owed()) === 0 && (await A.get(`/api/orders/${tabs.id}`)).data.status !== 'closed');
  r = await A.post(`/api/orders/${tabs.id}/split-close`, duo(X.pin, guestA.id));
  const onAcc = r.data.parts && r.data.parts[0];
  check('with a PIN and a customer the part goes on account', r.status === 201 && onAcc.payment_method === 'account' && (await owed()) === onAcc.total, r);
  check('every part comes back with its closed bill and items, ready to print', r.data.parts.every(p => p.bill && p.bill.total === p.total && p.orders.length > 0 && p.orders[0].items.length > 0), r.data.parts && r.data.parts.map(p => Object.keys(p)));

  // the first print of a split bill is the original, a second is a duplicate
  r = await A.post(`/api/orders/${onAcc.order_id}/bill-printed`);
  check('the first print of a split bill is the original', r.status === 200 && r.data.duplicate === false && r.data.copy === 1, r);
  r = await A.post(`/api/orders/${onAcc.order_id}/bill-printed`);
  check('printing it again is a duplicate copy', r.data.duplicate === true && r.data.copy === 2, r);
};
