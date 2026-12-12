'use strict';
/** Suite: staff can send one line to another kitchen than the menu's; customers cannot */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[kitchen override]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '29');
  const A = X.A;

  const food = (await A.post('/api/kitchens', { name: 'Food' })).data;
  const drinks = (await A.post('/api/kitchens', { name: 'Drinks' })).data;
  r = await A.get('/api/menu');
  const wings = r.data.find(m => m.name === 'Crispy Wings');
  const line = (extra = {}) => ({ menu_item_id: wings.id, name: wings.name, price: wings.price, quantity: 1, ...extra });
  const rows = async () => (await A.get('/api/orders/table/T1/all')).data.flatMap(o => o.items);

  r = await A.post('/api/orders', { table_id: 'T1', items: [line()] });
  check('without an override the menu decides (no kitchen = the main one)', r.status === 201 && r.data.items[0].kitchen_id === null, r);
  r = await A.post('/api/orders', { table_id: 'T1', items: [line({ kitchen_id: drinks.id })] });
  check('a line can be sent to another kitchen', r.status === 200, r);
  const all = await rows();
  check('and it stays a separate line from the plain one', all.length === 2 && all.some(i => i.kitchen_id === drinks.id) && all.some(i => i.kitchen_id === null), all);
  r = await A.post('/api/orders', { table_id: 'T1', items: [line({ kitchen_id: drinks.id })] });
  const merged = (await rows()).filter(i => i.kitchen_id === drinks.id);
  check('more of the same item for the same kitchen merges', r.status === 200 && merged.length === 1 && merged[0].quantity === 2, merged);
  r = await A.post('/api/orders', { table_id: 'T1', items: [line({ kitchen_id: 99999 })] });
  check('an unknown kitchen is refused', r.status === 400, r);
  r = await A.post('/api/orders', { table_id: 'T1', items: [line({ kitchen_id: null })] });
  check('null keeps the menu default', r.status === 200 && (await rows()).filter(i => i.kitchen_id === null)[0].quantity === 2, r);

  r = await A.post('/api/kiosk/ensure-token', { table_id: 'T2' });
  const guest = new Client(base);
  r = await guest.post(`/api/kiosk/${r.data.token}/order`, { items: [{ menu_item_id: wings.id, quantity: 1, kitchen_id: food.id }] });
  check('a customer\'s phone cannot choose the kitchen', r.status === 201 && r.data.items[0].kitchen_id === null, r);
};
