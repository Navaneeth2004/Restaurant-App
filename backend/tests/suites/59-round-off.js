'use strict';
/** Suite: round-off on the bill total: its own line, outside tax, frozen when the bill closes, shared by refunds, off by default */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[round-off]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '59');
  const A = X.A;
  const cat = (await A.get('/api/categories')).data[0].id;
  const dish = (await A.post('/api/menu', { category_id: cat, name: 'Odd dish', price: 33.33 })).data;
  const sell = async (table, quantity = 3, close = {}) => {
    const o = (await A.post('/api/orders', { table_id: table, items: [{ menu_item_id: dish.id, name: dish.name, price: dish.price, quantity, note: '' }] })).data;
    return { id: o.id, close: () => A.patch(`/api/orders/${o.id}/close`, { payment_method: 'cash', ...close }) };
  };
  const history = async () => (await A.get('/api/reports/history?tz_offset_min=0&limit=1000')).data;
  const quote = async (id) => (await A.get(`/api/orders/${id}/bill`)).data;

  const plain = await sell('T1');
  const before = await quote(plain.id);
  check('with round-off off the total keeps its paise and carries no round-off', before.round_off === 0 && before.total === Math.round((before.taxable + before.tax) * 100) / 100, before);
  await plain.close();

  r = await A.put('/api/settings', { round_off: '7' });
  check('only 1, 0.5 or off are accepted', r.status === 400, r);
  r = await A.put('/api/settings', { round_off: '1' });
  check('the owner can switch on rounding to the nearest rupee', r.status === 200, r);

  const one = await sell('T2');
  const q = await quote(one.id);
  const exact = Math.round((q.taxable + q.non_gst + q.tax) * 100) / 100;
  check('the total is a whole rupee and the difference is its own line', q.total === Math.round(exact) && q.round_off === Math.round((q.total - exact) * 100) / 100 && q.round_off !== 0, q);
  check('rounding does not touch the taxable value or the tax', q.taxable === Math.round(q.subtotal * 100) / 100 && q.tax > 0, q);
  r = await one.close();
  check('the bill closes at the rounded total', r.status === 200, r);
  const closed = (await history()).find(o => o.id === one.id);
  check('History shows the rounded total and the round-off', closed.bill.total === q.total && closed.bill.round_off === q.round_off, closed.bill);

  r = await A.put('/api/settings', { round_off: '' });
  const later = (await history()).find(o => o.id === one.id);
  check('a closed bill never changes when the setting is switched off later', later.bill.total === q.total && later.bill.round_off === q.round_off, later.bill);
  const old = (await history()).find(o => o.id === plain.id);
  check('and a bill closed before rounding was on is still unrounded', old.bill.round_off === 0, old.bill);
  const fresh = await quote((await sell('T3')).id);
  check('a new bill is unrounded again', fresh.round_off === 0, fresh);

  // half rupee
  await A.put('/api/settings', { round_off: '0.5' });
  const half = await quote((await sell('T4', 1)).id);
  check('half-rupee rounding rounds to the nearest 0.50', Math.round(half.total * 2) === half.total * 2 && Math.abs(half.round_off) <= 0.25, half);
  await A.put('/api/settings', { round_off: '' });

  // refunds share the round-off: the notes add up to the rounded bill
  const items = (await A.get(`/api/orders/${one.id}/credit-notes`)).data.items;
  r = await A.post(`/api/orders/${one.id}/credit-note`, { items: [{ item_id: items[0].id, quantity: 1 }], reason: 'Cold', refund_method: 'cash', pin: X.pin });
  const n1 = r.data;
  r = await A.post(`/api/orders/${one.id}/credit-note`, { items: [{ item_id: items[0].id, quantity: 2 }], reason: 'Rest', refund_method: 'cash', pin: X.pin });
  const n2 = r.data;
  check('the credit notes of a rounded bill add up to exactly the bill', n1 && n2 && Math.round((n1.total + n2.total) * 100) / 100 === q.total, { n1: n1 && n1.total, n2: n2 && n2.total, bill: q.total });
};
