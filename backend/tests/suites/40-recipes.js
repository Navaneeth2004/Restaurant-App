'use strict';
/** Suite: recipes (optional): cost per dish, stock taken off by sent orders and given back by cancels, auto sold-out */
module.exports = async (t) => {
  const { check, Client, base } = t;
  const A = t.S.shopA;
  let r;
  console.log('\n[recipes]');
  const items = (await A.get('/api/menu')).data;
  const dish = items[2];
  const plain = items[3];
  const line = (m, quantity = 1, note = '') => ({ menu_item_id: m.id, name: m.name, price: m.price, quantity, note });
  const table = (await A.get('/api/tables')).data.find(x => x.status === 'empty' && !x.is_parcel);
  const openOrder = async () => (await A.get(`/api/orders/table/${table.id}`)).data;
  const stockOf = async (id) => (await A.get('/api/inventory')).data.ingredients.find(i => i.id === id).stock;
  const dishNow = async () => (await A.get('/api/menu')).data.find(m => m.id === dish.id);
  const cancelAll = async () => { const o = await openOrder(); if (o && o.id) await A.patch(`/api/orders/${o.id}/cancel`); };

  const meat = (await A.post('/api/inventory/ingredients', { name: 'Recipe Chicken', unit: 'kg', cost: '200', opening: '10' })).data;
  const oil = (await A.post('/api/inventory/ingredients', { name: 'Recipe Oil', unit: 'l', cost: '100', opening: '1' })).data;

  r = await A.get('/api/inventory/recipes/config');
  check('recipes start switched off', r.status === 200 && r.data.enabled === false && r.data.auto_soldout === false && r.data.allowed === true, r);

  // writing a recipe
  r = await A.put(`/api/inventory/recipes/${dish.id}`, { lines: [{ ingredient_id: meat.id, quantity: '0.2' }, { ingredient_id: oil.id, quantity: '0.05' }] });
  check('the owner writes a recipe: cost and margin per portion', r.status === 200 && r.data.cost === 45 && r.data.lines.length === 2 && r.data.margin === Math.round((dish.price - 45) * 100) / 100, r);
  r = await A.put(`/api/inventory/recipes/${dish.id}`, { lines: [{ ingredient_id: meat.id, quantity: '1' }, { ingredient_id: meat.id, quantity: '2' }] });
  check('an ingredient listed twice is refused', r.status === 400, r);
  r = await A.put(`/api/inventory/recipes/${dish.id}`, { lines: [{ ingredient_id: meat.id, quantity: '0' }] });
  check('an amount of zero is refused', r.status === 400, r);
  r = await A.put(`/api/inventory/recipes/${dish.id}`, { lines: [{ ingredient_id: 999999, quantity: '1' }] });
  check('an unknown ingredient is refused', r.status === 400, r);
  r = await A.get(`/api/inventory/recipes/${dish.id}`);
  check('a refused save changes nothing', r.status === 200 && r.data.lines.length === 2, r);
  r = await A.put('/api/inventory/recipes/999999', { lines: [] });
  check('a dish that does not exist is refused', r.status === 404, r);

  r = await A.get('/api/inventory/recipes');
  const row = r.data.dishes.find(d => d.id === dish.id);
  check('the list shows the dish with its recipe and how much of the menu has one', r.status === 200 && row.has_recipe && row.cost === 45 && r.data.coverage.with_recipe === 1 && r.data.dishes.find(d => d.id === plain.id).has_recipe === false, r.data.coverage);

  // switched off at the owner's side: orders take nothing
  await A.post('/api/orders', { table_id: table.id, items: [line(dish, 2)] });
  check('with recipes off an order takes nothing from stock', (await stockOf(meat.id)) === 10);
  await cancelAll();

  r = await A.put('/api/inventory/recipes/config', { enabled: true });
  check('the owner switches recipes on', r.status === 200 && r.data.enabled === true, r);
  r = await A.put('/api/inventory/recipes/config', { enabled: 'maybe' });
  check('a switch must be on or off', r.status === 400, r);

  r = await A.post('/api/orders', { table_id: table.id, items: [line(dish, 3), line(plain, 1)] });
  check('the order is accepted as always', r.status === 201 || r.status === 200, r);
  check('sending an order takes each ingredient off stock', (await stockOf(meat.id)) === 9.4 && (await stockOf(oil.id)) === 0.85);
  await A.post('/api/orders', { table_id: table.id, items: [line(dish, 1)] });
  check('an add-on takes its own share', (await stockOf(meat.id)) === 9.2);

  const o = await openOrder();
  const dishLine = o.items.find(i => i.menu_item_id === dish.id);
  check('the dish is one line of 4', dishLine && dishLine.quantity === 4);
  r = await A.patch(`/api/orders/${o.id}/cancel-item`, { item_id: dishLine.id });
  check('cancelling the line gives back exactly what it took', r.status === 200 && (await stockOf(meat.id)) === 10 && (await stockOf(oil.id)) === 1, r);
  check('a dish without a recipe never touched stock', (await stockOf(meat.id)) === 10);

  await A.post('/api/orders', { table_id: table.id, items: [line(dish, 2, 'spicy')] });
  const o2 = await openOrder();
  r = await A.patch(`/api/orders/${o2.id}/cancel`);
  check('cancelling the whole round gives it back too', r.status === 200 && (await stockOf(meat.id)) === 10);
  await cancelAll();

  // never blocks a sale
  await A.post('/api/orders', { table_id: table.id, items: [line(dish, 60)] });
  check('stock may go below zero: the order still goes through', (await openOrder()).items.length === 1 && (await stockOf(meat.id)) < 0);
  await cancelAll();
  check('and a cancel brings it back', (await stockOf(meat.id)) === 10);
  await A.del(`/api/inventory/ingredients/${oil.id}`);
  r = await A.post('/api/orders', { table_id: table.id, items: [line(dish, 1)] });
  check('a removed ingredient never stops an order', r.status === 201 || r.status === 200, r);
  check('and the rest of the recipe still applies', (await stockOf(meat.id)) === 9.8);
  await cancelAll();

  // movements made by sales are not in the ledger list, but the stock graph and analytics see them
  r = await A.get('/api/inventory/ledger');
  check('the ledger lists people\'s entries, not every sale', r.status === 200 && r.data.rows.every(m => m.reason !== 'sale' && m.reason !== 'sale_return'), r.data);
  r = await A.get(`/api/inventory/ingredients/${meat.id}/history`);
  check('and so is an ingredient\'s own history', r.status === 200 && r.data.every(m => m.reason !== 'sale' && m.reason !== 'sale_return'), r.data);

  // analytics
  await A.post('/api/orders', { table_id: table.id, items: [line(dish, 5)] });
  r = await A.get('/api/inventory/analytics');
  const rec = r.data.recipes;
  check('the analytics turn the recipe panels on', r.status === 200 && rec.available === true && rec.summary.cost > 0 && Array.isArray(rec.by_dish) && rec.by_ingredient.some(i => i.name === 'Recipe Chicken' && i.expected_used === 1), rec);
  await cancelAll();
  r = await A.get(`/api/inventory/ingredients/${meat.id}/series`);
  check('the stock graph includes sales', r.status === 200 && r.data.days[r.data.days.length - 1].stock === 10, r.data.days.slice(-1));

  // a stocktake after sales shows only what was not explained by them
  await A.post('/api/orders', { table_id: table.id, items: [line(dish, 5)] });
  r = await A.post('/api/inventory/stocktake', { counts: [{ ingredient_id: meat.id, counted: '8.5' }] });
  r = await A.get('/api/inventory/analytics');
  const gap = r.data.recipes.by_ingredient.find(i => i.name === 'Recipe Chicken');
  check('the stocktake gap is what the recipe did not explain', Math.abs(gap.counted_gap - (-0.5)) < 0.001, gap);
  await cancelAll();

  // auto sold-out
  r = await A.put('/api/inventory/recipes/config', { auto_soldout: true });
  check('auto sold-out is switched on', r.status === 200 && r.data.auto_soldout === true, r);
  await A.post('/api/inventory/stocktake', { counts: [{ ingredient_id: meat.id, counted: '0' }] });
  check('a dish whose ingredient ran out is marked Sold Out', (await dishNow()).available === 0);
  await A.post('/api/inventory/receive', { lines: [{ ingredient_id: meat.id, quantity: '5' }] });
  check('and is back on sale once it is restocked', (await dishNow()).available === 1);
  await A.put(`/api/menu/${dish.id}`, { available: 'false' });
  await A.post('/api/inventory/stocktake', { counts: [{ ingredient_id: meat.id, counted: '0' }] });
  await A.post('/api/inventory/receive', { lines: [{ ingredient_id: meat.id, quantity: '5' }] });
  check('a dish a person made Sold Out stays that way', (await dishNow()).available === 0);
  await A.put(`/api/menu/${dish.id}`, { available: 'true' });
  await A.post('/api/inventory/stocktake', { counts: [{ ingredient_id: meat.id, counted: '0' }] });
  check('sold out by the app again', (await dishNow()).available === 0);
  r = await A.put('/api/inventory/recipes/config', { auto_soldout: false });
  check('switching auto sold-out off puts the dish back', (await dishNow()).available === 1);

  // copy and clear
  r = await A.post(`/api/inventory/recipes/${plain.id}/copy`, { from_id: dish.id });
  check('a recipe can be copied to another dish', r.status === 200 && r.data.lines.length === 1, r);
  r = await A.post(`/api/inventory/recipes/${plain.id}/copy`, { from_id: plain.id });
  check('copying onto itself is refused', r.status === 400, r);
  r = await A.put(`/api/inventory/recipes/${plain.id}`, { lines: [] });
  check('an empty recipe removes it', r.status === 200 && r.data.lines.length === 0, r);

  // access: admin only, and the plan can take it away
  const made = await A.post('/api/staff', { name: 'Recipe waiter', pin: '2957', role: 'waiter', admin_pin: t.S.shopPin });
  r = await A.post('/api/staff/verify', { pin: '2957' });
  if (r.status === 200 && r.data.role === 'waiter') {
    r = await A.get('/api/inventory/recipes');
    check('a waiter cannot see recipes or their costs', r.status === 403, r);
    await A.post('/api/staff/verify', { pin: t.S.shopPin });
    await A.del(`/api/staff/${made.data.id}`, { admin_pin: t.S.shopPin });
  } else check('the waiter login worked for the role check', false, { made, r });

  const R = new Client(base);
  await t.rootLogin(R);
  const restaurant = `/api/root/restaurants/${t.S.shopId}`;
  await R.patch(restaurant, { features: { 'inventory.recipes': false } });
  r = await A.get('/api/inventory/recipes');
  check('root can switch recipes off for a restaurant', r.status === 403 && r.data.code === 'feature_disabled', r);
  const before = await stockOf(meat.id);
  r = await A.post('/api/orders', { table_id: table.id, items: [line(dish, 2)] });
  check('with the plan feature off orders are untouched and take nothing', (r.status === 201 || r.status === 200) && (await stockOf(meat.id)) === before);
  await cancelAll();
  await R.patch(restaurant, { features: { 'inventory.recipes': true } });
  await A.put('/api/inventory/recipes/config', { enabled: false });
  await A.put(`/api/inventory/recipes/${dish.id}`, { lines: [] });
};
