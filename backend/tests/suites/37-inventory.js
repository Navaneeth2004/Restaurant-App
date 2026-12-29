'use strict';
/** Suite: raw-material stock (Inventory) and the portion-count order limit */
module.exports = async (t) => {
  const { check } = t;
  const A = t.S.shopA;
  let r;
  console.log('\n[inventory]');

  // portion counts: an order cannot take more than is left
  const menu = (await A.get('/api/menu')).data;
  const item = menu[0];
  const table = (await A.get('/api/tables')).data.find(x => x.status === 'empty' && !x.is_parcel);
  const line = (n) => ({ menu_item_id: item.id, name: item.name, price: item.price, quantity: n, note: '' });
  await A.put(`/api/menu/${item.id}`, { stock_count: '5' });
  r = await A.post('/api/orders', { table_id: table.id, items: [line(8)] });
  check('an order for more than is left is refused with how many are left', r.status === 400 && /Only 5/.test(r.data.error || r.data.message || JSON.stringify(r.data)), r);
  check('and nothing was ordered or counted', (await A.get('/api/menu')).data.find(m => m.id === item.id).stock_count === 5);
  r = await A.post('/api/orders', { table_id: table.id, items: [line(5)] });
  check('exactly what is left is allowed', r.status === 201 || r.status === 200, r);
  r = await A.post('/api/orders', { table_id: table.id, items: [line(1)] });
  check('then it is sold out and refused', r.status === 400 && /sold out/i.test(JSON.stringify(r.data)), r);
  const open = (await A.get(`/api/orders/table/${table.id}`)).data;
  await A.patch(`/api/orders/${open.id}/cancel`);
  await A.put(`/api/menu/${item.id}`, { stock_count: '', available: 'true' });

  // ingredients
  r = await A.post('/api/inventory/ingredients', { name: 'Chicken', unit: 'kg', low_level: '2', cost: '220', opening: '10' });
  const chicken = r.data;
  check('the owner adds an ingredient with opening stock', r.status === 201 && chicken.stock === 10 && chicken.unit === 'kg' && chicken.low === false, r);
  r = await A.post('/api/inventory/ingredients', { name: 'chicken', unit: 'kg' });
  check('a duplicate name is refused', r.status === 400, r);
  r = await A.post('/api/inventory/ingredients', { name: 'Slime', unit: 'bags' });
  check('an unknown unit is refused', r.status === 400, r);
  r = await A.post('/api/inventory/ingredients', { name: 'Oil', unit: 'l', low_level: '1.5' });
  const oil = r.data;
  check('decimals work in litres', r.status === 201 && oil.low_level === 1.5 && oil.stock === 0 && oil.low === true, r);

  r = await A.post('/api/inventory/receive', { supplier: 'Market', lines: [{ ingredient_id: chicken.id, quantity: '4.5', cost: '230' }, { ingredient_id: oil.id, quantity: '15' }] });
  const byName = (name) => r.data.ingredients.find(i => i.name === name);
  check('a delivery adds to stock', r.status === 201 && byName('Chicken').stock === 14.5 && byName('Oil').stock === 15, r);
  check('the price paid becomes the current cost', byName('Chicken').cost === 230);
  r = await A.post('/api/inventory/receive', { lines: [{ ingredient_id: chicken.id, quantity: '-2' }] });
  check('a negative delivery is refused', r.status === 400, r);
  r = await A.post('/api/inventory/receive', { lines: [] });
  check('an empty delivery is refused', r.status === 400, r);

  r = await A.post('/api/inventory/wastage', { ingredient_id: chicken.id, quantity: '12.8', reason: 'spoiled' });
  check('wastage takes stock off and can run it low', r.status === 201 && r.data.stock === 1.7 && r.data.low === true, r);
  r = await A.get('/api/inventory');
  check('the list says how many are low', r.status === 200 && r.data.low_count === 1 && r.data.ingredients.length === 2, r);

  r = await A.post('/api/inventory/stocktake', { counts: [{ ingredient_id: chicken.id, counted: '3' }, { ingredient_id: oil.id, counted: '15' }] });
  check('a stocktake corrects only what differs', r.status === 201 && r.data.corrected === 1 && r.data.ingredients.find(i => i.name === 'Chicken').stock === 3, r);
  r = await A.get(`/api/inventory/ingredients/${chicken.id}/history`);
  check('every change is on record, newest first', r.status === 200 && r.data.length === 4 && r.data[0].reason === 'stocktake' && r.data[0].quantity === 1.3 && r.data[3].reason === 'opening', r);

  r = await A.put(`/api/inventory/ingredients/${chicken.id}`, { unit: 'g' });
  check('the unit cannot change while there is stock', r.status === 400, r);
  r = await A.put(`/api/inventory/ingredients/${chicken.id}`, { low_level: '5' });
  check('the low level can change', r.status === 200 && r.data.low === true && r.data.low_level === 5, r);

  r = await A.del(`/api/inventory/ingredients/${oil.id}`);
  check('an ingredient can be removed', r.status === 200 && (await A.get('/api/inventory')).data.ingredients.length === 1, r);
  r = await A.post('/api/inventory/ingredients', { name: 'Oil', unit: 'l' });
  check('and its name can be used again', r.status === 201, r);
};
