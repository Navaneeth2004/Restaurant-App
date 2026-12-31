'use strict';
/** Suite: price lists (AC / non-AC / parcel): the menu and the orders follow the list a table is on */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[price lists]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '56');
  const A = X.A;
  const [a] = (await A.get('/api/menu')).data;
  const line = (price, quantity = 1) => ({ menu_item_id: a.id, name: a.name, price, quantity, note: '' });
  const ac = a.price + 40;

  r = await A.post('/api/price-lists', { name: 'AC' });
  check('price lists: a list can be made', r.status === 201 && r.data.name === 'AC', r);
  const listId = r.data.id;
  r = await A.post('/api/price-lists', { name: 'ac' });
  check('price lists: a name is used once', r.status === 409, r);
  r = await A.put(`/api/price-lists/${listId}/prices`, { prices: [{ menu_item_id: a.id, price: ac }] });
  check('price lists: an item can cost more on a list', r.status === 200 && r.data.length === 1, r);
  r = await A.put(`/api/price-lists/${listId}/prices`, { prices: [{ menu_item_id: a.id, price: -1 }] });
  check('price lists: a bad price is refused', r.status === 400, r);

  r = await A.get('/api/menu?table_id=T1');
  check('price lists: a table on no list sees the normal prices', r.data.find(i => i.id === a.id).price === a.price, r.data);
  r = await A.put('/api/price-lists/tables/T1', { list_id: listId });
  check('price lists: a table can be put on the list', r.status === 200, r);
  r = await A.get('/api/menu?table_id=T1');
  check('price lists: that table sees the list prices', r.data.find(i => i.id === a.id).price === ac, r.data);
  r = await A.get('/api/menu?table_id=T2');
  check('price lists: other tables are not affected', r.data.find(i => i.id === a.id).price === a.price, r.data);

  r = await A.post('/api/orders', { table_id: 'T1', items: [line(a.price)] });
  check('price lists: ordering at the normal price on a list table is refused', r.status === 400 && /changed/.test(r.data.error || ''), r);
  r = await A.post('/api/orders', { table_id: 'T1', items: [line(ac, 2)] });
  check('price lists: the order is priced from the list', r.status === 201 && r.data.items[0].price === ac && r.data.total >= ac * 2, r.data);
  r = await A.post('/api/orders', { table_id: 'T2', items: [line(ac)] });
  check('price lists: another table cannot use the list price', r.status === 400, r);

  r = await A.put('/api/price-lists/parcel', { list_id: listId });
  check('price lists: parcel orders can use a list', r.status === 200 && r.data.parcel_list === listId, r);
  r = await A.get('/api/menu?table_id=P1');
  check('price lists: parcel sees that list', r.data.find(i => i.id === a.id).price === ac, r.data);

  r = await A.put(`/api/price-lists/${listId}/prices`, { prices: [{ menu_item_id: a.id, price: null }] });
  check('price lists: taking the price away restores the normal one', r.status === 200 && r.data.length === 0, r);
  r = await A.del(`/api/price-lists/${listId}`);
  r = await A.get('/api/price-lists');
  check('price lists: deleting a list frees its tables and parcels', r.data.lists.length === 0 && r.data.parcel_list === null, r.data);

  // today's prices: items that change every day are set on one screen; an item not set today is flagged and hidden from customers
  const fish = (await A.get('/api/menu')).data[1];
  r = await A.put('/api/menu/daily-prices', { prices: [{ id: fish.id, price: 300 }] });
  check('today\'s prices: an item must be marked as a daily-price item first', r.status === 400, r);
  r = await A.put(`/api/menu/${fish.id}/daily`, { daily: true });
  check('today\'s prices: an item can be marked', r.status === 200, r);
  let item = (await A.get('/api/menu')).data.find(i => i.id === fish.id);
  check('today\'s prices: not set yet today means flagged', item.daily_price === 1 && item.price_stale === true, item);
  const kiosk = (await A.post('/api/kiosk/ensure-token', { table_id: 'T2' })).data.token;
  const anon = new Client(base);
  let cm = await anon.get(`/api/kiosk/${kiosk}/menu`);
  check('today\'s prices: customers are not offered it until the price is set', !cm.data.items.some(i => i.id === fish.id), cm.data.items.map(i => i.id));
  r = await A.put('/api/menu/daily-prices', { prices: [{ id: fish.id, price: 325.5 }] });
  check('today\'s prices: the morning prices are saved', r.status === 200, r);
  item = (await A.get('/api/menu')).data.find(i => i.id === fish.id);
  check('today\'s prices: the price is the new one and no longer flagged', item.price === 325.5 && item.price_stale === false, item);
  cm = await anon.get(`/api/kiosk/${kiosk}/menu`);
  check('today\'s prices: customers see it once it is set', cm.data.items.some(i => i.id === fish.id && i.price === 325.5), cm.data.items.map(i => i.id));
  r = await A.put('/api/menu/daily-prices', { prices: [{ id: fish.id, price: -2 }] });
  check('today\'s prices: a bad price is refused', r.status === 400, r);
  // add-on prices follow the list too, and a missed bill is priced like the sale would have been
  r = await A.post('/api/menu/addon-groups', { name: 'Extras', required: false, multiple: true, addons: [{ name: 'Cheese', price: 20 }] });
  await A.put(`/api/menu/${a.id}/addon-groups`, { group_ids: [r.data.id] });
  const cheese = (await A.get('/api/menu')).data.find(i => i.id === a.id).addon_groups[0].addons[0];
  r = await A.post('/api/price-lists', { name: 'Rooftop' });
  const roof = r.data.id;
  await A.put(`/api/price-lists/${roof}/prices`, { prices: [{ menu_item_id: a.id, price: a.price + 40 }] });
  r = await A.put(`/api/price-lists/${roof}/addon-prices`, { prices: [{ addon_id: cheese.id, price: 35 }] });
  check('add-on prices: an add-on can cost more on a list', r.status === 200 && r.data.length === 1 && r.data[0].price === 35, r);
  r = await A.put(`/api/price-lists/${roof}/addon-prices`, { prices: [{ addon_id: 999999, price: 5 }] });
  check('add-on prices: an add-on that does not exist is refused', r.status === 400, r);
  r = await A.put(`/api/price-lists/${roof}/addon-prices`, { prices: [{ addon_id: cheese.id, price: -3 }] });
  check('add-on prices: a bad price is refused', r.status === 400, r);
  await A.put('/api/price-lists/tables/T3', { list_id: roof });
  r = await A.get('/api/menu?table_id=T3');
  check('add-on prices: that table sees the list price of the add-on', r.data.find(i => i.id === a.id).addon_groups[0].addons[0].price === 35, r.data);
  r = await A.get('/api/menu?table_id=T4');
  check('add-on prices: other tables see the normal add-on price', r.data.find(i => i.id === a.id).addon_groups[0].addons[0].price === 20, r.data);
  const withCheese = (price) => ({ menu_item_id: a.id, name: a.name, price, quantity: 1, note: '', addon_ids: [cheese.id] });
  r = await A.post('/api/orders', { table_id: 'T3', items: [withCheese(a.price + 40 + 20)] });
  check('add-on prices: the normal add-on price is refused on a list table', r.status === 400, r);
  r = await A.post('/api/orders', { table_id: 'T3', items: [withCheese(a.price + 40 + 35)] });
  check('add-on prices: the order is priced with the list\'s add-on price', r.status === 201 && r.data.items[0].price === a.price + 75, r.data);

  const missed = { items: [{ menu_item_id: a.id, quantity: 1, addon_ids: [cheese.id] }], reason: 'Forgot to bill', payment_method: 'cash', pin: X.pin };
  r = await A.post('/api/orders/late-bill', { ...missed, table_id: 'T3' });
  const lateOrder = (await A.get(`/api/orders/${r.data.id}`)).data;
  check('missed bills: a bill added afterwards uses the price list of its table', r.status === 201 && lateOrder.items[0].price === a.price + 75, lateOrder.items);
  r = await A.post('/api/orders/late-bill', { ...missed, table_id: 'T4' });
  check('missed bills: a table on no list uses the normal prices', r.status === 201 && Math.abs((await A.get(`/api/orders/${r.data.id}`)).data.items[0].price - (a.price + 20)) < 0.001, r);
  await A.put('/api/price-lists/parcel', { list_id: roof });
  r = await A.get('/api/menu?order_type=parcel');
  check('missed bills: the menu for a parcel shows the parcel list', r.data.find(i => i.id === a.id).price === a.price + 40, r.data);
  r = await A.post('/api/orders/late-bill', { ...missed, order_type: 'parcel' });
  check('missed bills: a parcel bill added afterwards uses the parcel list', r.status === 201 && (await A.get(`/api/orders/${r.data.id}`)).data.items[0].price === a.price + 75, r);
  r = await A.put(`/api/price-lists/${roof}/addon-prices`, { prices: [{ addon_id: cheese.id, price: null }] });
  check('add-on prices: taking the price away restores the normal one', r.status === 200 && r.data.length === 0, r);
};
