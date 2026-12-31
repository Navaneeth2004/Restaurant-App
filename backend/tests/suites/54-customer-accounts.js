'use strict';
/** Suite: customer accounts (khata) and advances: putting a bill on account, limits, money received, and where it must NOT be allowed */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[customer accounts]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '54');
  const A = X.A;
  const [a] = (await A.get('/api/menu')).data;
  const line = (quantity) => ({ menu_item_id: a.id, name: a.name, price: a.price, quantity, note: '' });
  const as = (pin) => A.post('/api/staff/verify', { pin });
  const money = (n) => Math.round(n * 100) / 100;
  const sell = async (table, quantity = 2) => {
    const o = (await A.post('/api/orders', { table_id: table, items: [line(quantity)] })).data;
    await A.patch(`/api/orders/${o.id}/deliver`);
    return o.id;
  };
  const balance = async (id) => (await A.get('/api/customers?q=')).data.find(c => c.id === id).balance;

  await A.post('/api/staff', { name: 'Priya', pin: '5826', role: 'supervisor', admin_pin: X.pin });
  await A.post('/api/staff', { name: 'Wally', pin: '7391', role: 'waiter', admin_pin: X.pin });
  await as('7391');

  // customers
  r = await A.post('/api/customers', { name: '  ', phone: '9876543210' });
  check('a customer needs a name', r.status === 400, r);
  r = await A.post('/api/customers', { name: 'Ravi', phone: '12' });
  check('and a real phone number if one is given', r.status === 400, r);
  r = await A.post('/api/customers', { name: 'Ravi Kumar', phone: '98765 43210' });
  const ravi = r.data;
  check('a waiter can add a customer', r.status === 201 && ravi.phone === '919876543210' && ravi.balance === 0, r);
  r = await A.post('/api/customers', { name: 'Ravi again', phone: '9876543210' });
  check('the same phone is the same customer, not a second one', r.status === 201 && r.data.id === ravi.id, r);
  r = await A.get('/api/customers?q=ravi');
  check('customers are found by name', r.data.length === 1 && r.data[0].id === ravi.id, r.data);
  r = await A.get('/api/customers?q=98765');
  check('and by phone', r.data.length === 1, r.data);

  // a bill on account
  const o1 = await sell('T1');
  const total = (await A.get(`/api/orders/${o1}/bill`)).data.total;
  r = await A.patch(`/api/orders/${o1}/close`, { payment_method: 'account', customer_id: ravi.id });
  check('putting a bill on account needs an approval PIN', r.status === 403, r);
  r = await A.patch(`/api/orders/${o1}/close`, { payment_method: 'account', customer_id: ravi.id, pin: '7391' });
  check('a waiter\'s own PIN is not enough', r.status === 403, r);
  r = await A.patch(`/api/orders/${o1}/close`, { payment_method: 'account', pin: '5826' });
  check('and a customer must be chosen', r.status === 400, r);
  r = await A.patch(`/api/orders/${o1}/close`, { payment_method: 'account', customer_id: 99999, pin: '5826' });
  check('a customer that does not exist is refused', r.status === 400, r);
  r = await A.patch(`/api/orders/${o1}/close`, { payment_method: 'account', customer_id: ravi.id, pin: '5826' });
  check('a supervisor approves it and the bill closes', r.status === 200, r);
  check('the whole bill is now what Ravi owes', (await balance(ravi.id)) === total, await balance(ravi.id));
  r = await A.get('/api/tables');
  check('the table is free', r.data.find(x => x.id === 'T1').status === 'empty');
  await as(X.pin);
  r = await A.get(`/api/orders/${o1}/events`);
  check('the bill log says who approved putting it on account', r.data.some(e => e.kind === 'on_account' && e.approved_by === 'Priya' && e.detail.customer === 'Ravi Kumar'), r.data);
  const h = (await A.get('/api/reports/history?tz_offset_min=0&limit=1000')).data.find(o => o.id === o1);
  check('it is still a normal invoice, with its number and tax', h.invoice_no > 0 && h.payment_method === 'account' && h.customer_name === 'Ravi Kumar', h);
  await as('7391');

  // part paid, the rest on account
  const o2 = await sell('T2');
  const total2 = (await A.get(`/api/orders/${o2}/bill`)).data.total;
  r = await A.patch(`/api/orders/${o2}/close`, { payment_method: 'account', customer_id: ravi.id, pin: '5826', amount_paid: total2 + 5 });
  check('the guest cannot pay more than the bill and put the rest on account', r.status === 400, r);
  r = await A.patch(`/api/orders/${o2}/close`, { payment_method: 'account', customer_id: ravi.id, pin: '5826', amount_paid: total2 });
  check('nothing left to put on account is refused', r.status === 400, r);
  r = await A.patch(`/api/orders/${o2}/close`, { payment_method: 'account', customer_id: ravi.id, pin: '5826', amount_paid: 5 });
  check('part paid now, the rest on account', r.status === 200, r);
  check('only the unpaid part is added', (await balance(ravi.id)) === money(total + total2 - 5), await balance(ravi.id));

  // the limit
  await as(X.pin);
  r = await A.patch(`/api/customers/${ravi.id}`, { credit_limit: 25 });
  check('the admin can set a credit limit', r.status === 200 && r.data.credit_limit === 25, r);
  await as('7391');
  const o3 = await sell('T3');
  r = await A.patch(`/api/orders/${o3}/close`, { payment_method: 'account', customer_id: ravi.id, pin: '5826' });
  check('a bill that would take the customer over the limit is refused', r.status === 409 && r.data.code === 'over_limit', r);
  r = await A.get('/api/tables');
  check('and the table stays open', r.data.find(x => x.id === 'T3').status === 'waiting_bill', r.data.find(x => x.id === 'T3'));
  r = await A.patch(`/api/orders/${o3}/close`, { payment_method: 'cash' });
  check('it can be paid another way', r.status === 200, r);

  // money received, and an advance
  const owed = await balance(ravi.id);
  r = await A.post(`/api/customers/${ravi.id}/receive`, { amount: 100, method: 'cash' });
  check('money received needs an approval PIN', r.status === 403, r);
  r = await A.post(`/api/customers/${ravi.id}/receive`, { amount: 0, method: 'cash', pin: '5826' });
  check('and an amount', r.status === 400, r);
  r = await A.post(`/api/customers/${ravi.id}/receive`, { amount: 100, method: 'bitcoin', pin: '5826' });
  check('and a real way of paying', r.status === 400, r);
  r = await A.post(`/api/customers/${ravi.id}/receive`, { amount: 100, method: 'upi', pin: '5826' });
  check('a payment lowers what the customer owes', r.status === 201 && r.data.balance === money(owed - 100), r);
  r = await A.post(`/api/customers/${ravi.id}/receive`, { amount: owed + 400, method: 'cash', pin: X.pin });
  check('more than is owed becomes an advance (a negative balance)', r.status === 201 && r.data.balance === -500, r);
  await as(X.pin);
  await A.patch(`/api/customers/${ravi.id}`, { credit_limit: '' });
  await as('7391');
  const o4 = await sell('T4');
  const total4 = (await A.get(`/api/orders/${o4}/bill`)).data.total;
  r = await A.patch(`/api/orders/${o4}/close`, { payment_method: 'account', customer_id: ravi.id, pin: '5826' });
  check('the next bill on account uses the advance up', r.status === 200 && (await balance(ravi.id)) === money(-500 + total4), await balance(ravi.id));

  // the ledger and the reports
  await as(X.pin);
  r = await A.get(`/api/customers/${ravi.id}/ledger`);
  check('the ledger lists every sale and payment', r.status === 200 && r.data.entries.length >= 5 && r.data.entries.some(e => e.kind === 'received' && e.approved_by === 'Priya'), r.data.entries.length);
  r = await as('7391');
  r = await A.get(`/api/customers/${ravi.id}/ledger`);
  check('a waiter cannot read the ledger', r.status === 403, r);
  await as(X.pin);

  // where it must not be allowed
  const o5 = await sell('T5');
  r = await A.patch(`/api/orders/${o5}/payment`, { payment_method: 'account', pin: X.pin });
  await A.patch(`/api/orders/${o5}/close`, { payment_method: 'cash' });
  r = await A.patch(`/api/orders/${o5}/payment`, { payment_method: 'account', pin: X.pin });
  check('a closed bill cannot be edited into "on account"', r.status === 400, r);
  r = await A.post('/api/orders/late-bill', { table_id: 'T3', items: [{ menu_item_id: a.id, quantity: 1, price: 1 }], payment_method: 'account', reason: 'Forgot', pin: X.pin });
  check('a missed bill cannot be put on account', r.status === 400, r);

  await A.put('/api/settings', { report_email_to: 'ops54@test.example', tz_offset_min: '0' });
  await A.post('/api/reports/daily-email/test');
  const mail = t.mailer.outbox.filter(m => m.to === 'ops54@test.example').pop();
  check('the closing email says what customers owe and the advances held', mail && /Customer accounts/.test(mail.text) && /Owed to you|Advances you hold/.test(mail.text), mail && mail.text);
};
