'use strict';
/** Suite: the cash a shift expects counts money when it physically moves: cash bills, customers' cash, paid in/out, cash refunds; an advance used on a bill is no new cash */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[shift cash flow]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '60');
  const A = X.A;
  const cat = (await A.get('/api/categories')).data[0].id;
  const big = (await A.post('/api/menu', { category_id: cat, name: 'Banquet tray', price: 9700, tax_mode: 'none' })).data;
  const small = (await A.post('/api/menu', { category_id: cat, name: 'Sweet box', price: 300, tax_mode: 'none' })).data;
  const sell = async (table, item, pay = {}) => {
    const o = (await A.post('/api/orders', { table_id: table, items: [{ menu_item_id: item.id, name: item.name, price: item.price, quantity: 1, note: '' }] })).data;
    await A.patch(`/api/orders/${o.id}/deliver`);
    r = await A.patch(`/api/orders/${o.id}/close`, { payment_method: 'cash', ...pay });
    return o.id;
  };
  const expected = async () => (await A.get('/api/shifts/current')).data.expected_cash;

  await A.post('/api/shifts/open', { opening_float: 2000, pin: X.pin });
  await sell('T1', big);
  const sweet = await sell('T2', small);
  check('the cash bills are counted on top of the float', (await expected()) === 12000, await expected());

  const ravi = (await A.post('/api/customers', { name: 'Ravi Kumar', phone: '9876543210' })).data;
  r = await A.post(`/api/customers/${ravi.id}/receive`, { amount: 500, method: 'cash', pin: X.pin });
  check('cash a customer hands over for their account is cash in the drawer', r.status === 201 && (await expected()) === 12500, await expected());
  r = await A.post(`/api/customers/${ravi.id}/receive`, { amount: 40, method: 'upi', pin: X.pin });
  check('but money paid by UPI is not', (await expected()) === 12500, await expected());

  const item = (await A.get(`/api/orders/${sweet}/credit-notes`)).data.items[0];
  r = await A.post(`/api/orders/${sweet}/credit-note`, { items: [{ item_id: item.id, quantity: 1 }], reason: 'Stale', refund_method: 'cash', pin: X.pin });
  check('a cash refund leaves the drawer', r.status === 201 && (await expected()) === 12200, await expected());
  const before = await expected();
  const other = (await A.get('/api/menu')).data[0];
  const onAccount = (await A.post('/api/orders', { table_id: 'T3', items: [{ menu_item_id: small.id, name: small.name, price: small.price, quantity: 1, note: '' }] })).data;
  await A.patch(`/api/orders/${onAccount.id}/deliver`);
  r = await A.patch(`/api/orders/${onAccount.id}/close`, { payment_method: 'account', customer_id: ravi.id, pin: X.pin });
  check('an advance used on a bill is not cash again', r.status === 200 && (await expected()) === before && other, await expected());
  r = await A.get('/api/shifts/current');
  check('the shift shows each part', r.data.khata_cash === 500 && r.data.cash_refunds === 300 && r.data.cash_sales === 10000, r.data);

  r = await A.get('/api/reports/today');
  const methods = Object.fromEntries(r.data.collected.byMethod.map(m => [m.method, m.total]));
  check('money paid into accounts is shown by method', r.data.collected.total === 540 && methods.cash === 500 && methods.upi === 40, r.data.collected);
  check('and is not counted as sales', r.data.revenue === 10000 - 300 + 300, r.data.revenue);

  r = await A.post('/api/shifts/close', { counted_cash: 12200, pin: X.pin });
  check('closing keeps what was expected and the parts', r.status === 200 && r.data.expected_cash === 12200 && r.data.difference === 0 && r.data.khata_cash === 500 && r.data.cash_refunds === 300, r.data);
};
