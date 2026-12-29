'use strict';
/** Suite: parcel numbers only go up, and a paid parcel stays on the kitchen screen until it is handed over */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { check } = t;
  const R = new t.Client(t.base);
  await t.rootLogin(R);
  const shop = await makeRestaurant(t, R, '41');
  const A = shop.A;
  t.S.shopA = A; t.S.shopId = shop.id; t.S.shopPin = shop.pin; // the next suite reuses this signed-in restaurant (sign-in attempts are rate-limited per run)
  const menu = await A.get('/api/menu');
  const wings = menu.data.find(m => m.name === 'Crispy Wings');
  const line = { menu_item_id: wings.id, name: wings.name, price: wings.price, quantity: 1 };
  let r;

  console.log('\n[parcel numbers and kitchen]');
  r = await A.post('/api/parcel/slot', { customer_name: 'A' });
  const a = r.data.id;
  r = await A.post('/api/parcel/slot', { customer_name: 'B' });
  const b = r.data.id;
  check('parcel numbers count up', a === 'P1' && b === 'P2', [a, b]);
  r = await A.del(`/api/parcel/slot/${b}`);
  r = await A.post('/api/parcel/slot', { customer_name: 'C' });
  check('a removed number is never given out again', r.data.id === 'P3', r.data);

  await A.post('/api/orders', { table_id: a, items: [line] });
  r = await A.get('/api/orders/kitchen');
  const mine = r.data.find(o => o.table_id === a);
  check('the kitchen list carries the parcel', !!mine && mine.status === 'active', r.data);

  r = await A.patch(`/api/orders/${mine.id}/close`, { payment_method: 'cash', order_type: 'parcel' });
  check('a parcel can be paid while still in the kitchen', r.status === 200, r);
  r = await A.get('/api/orders/kitchen');
  const held = r.data.find(o => o.id === mine.id);
  check('a paid parcel stays on the kitchen list', !!held && held.status === 'closed' && held.kitchen_pending === 1, held);
  r = await A.get('/api/orders/active');
  check('the admin floor list does not include it', !r.data.some(o => o.id === mine.id));
  r = await A.get('/api/tables');
  check('the parcel slot is free after payment', r.data.find(x => x.id === a).status === 'empty');

  r = await A.patch(`/api/orders/${mine.id}/deliver`);
  check('kitchen hands the paid parcel over', r.status === 200, r);
  r = await A.get('/api/orders/kitchen');
  check('it leaves the kitchen list', !r.data.some(o => o.id === mine.id));
  r = await A.get('/api/tables');
  check('handing over does not touch the table', r.data.find(x => x.id === a).status === 'empty');

  await A.post('/api/orders', { table_id: 'T5', items: [line] });
  r = await A.get('/api/orders/table/T5');
  const dine = r.data;
  await A.patch(`/api/orders/${dine.id}/close`, { payment_method: 'cash' });
  r = await A.get('/api/orders/kitchen');
  check('a paid dine-in order is not kept in the kitchen', !r.data.some(o => o.id === dine.id));
  r = await A.get(`/api/orders/${dine.id}`);
  check('dine-in is never held', r.data.kitchen_pending === 0, r.data);
};
