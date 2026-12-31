'use strict';
/** Suite: several kitchens (main kitchen, assigning items, ready per kitchen, plan limit) */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[kitchens]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '27');
  const A = X.A;

  r = await A.post('/api/kitchens', { name: '  ' });
  check('a kitchen needs a name', r.status === 400, r);
  r = await A.post('/api/kitchens', { name: 'Food' });
  const food = r.data;
  check('the first kitchen is the main kitchen', r.status === 201 && food.is_main === 1, r);
  r = await A.post('/api/kitchens', { name: 'Ice cream' });
  const ice = r.data;
  check('the next ones are not', r.status === 201 && ice.is_main === 0, r);
  r = await A.post('/api/kitchens', { name: 'food' });
  check('kitchen names are unique', r.status === 409, r);

  r = await A.get('/api/menu');
  const wings = r.data.find(m => m.name === 'Crispy Wings');
  const cream = r.data.find(m => m.name === 'Ice Cream');
  const assign = (id, kitchen) => { const fd = new FormData(); fd.append('kitchen_id', String(kitchen)); return A.call('PUT', `/api/menu/${id}`, fd); };
  r = await assign(cream.id, ice.id);
  check('a menu item is assigned to a kitchen', r.status === 200 && r.data.kitchen_id === ice.id, r);
  r = await assign(cream.id, 99999);
  check('an unknown kitchen is refused', r.status === 400, r);

  const line = (m) => ({ menu_item_id: m.id, name: m.name, price: m.price, quantity: 1 });
  r = await A.post('/api/orders', { table_id: 'T1', items: [line(wings), line(cream)] });
  const orderId = r.data.id;
  check('an order with items for two kitchens', r.status === 201, r);
  r = await A.get('/api/orders/active');
  const items = r.data.find(o => o.id === orderId).items;
  check('an item remembers its kitchen; no kitchen means the main one',
    items.find(i => i.name === 'Ice Cream').kitchen_id === ice.id && items.find(i => i.name === 'Crispy Wings').kitchen_id === null, items);

  const ready = `/api/orders/${orderId}/ready`;
  r = await A.patch(ready, {});
  check('"ready" needs a kitchen', r.status === 400, r);
  r = await A.patch(ready, { kitchen_id: ice.id });
  const part = r.data.order;
  check('one kitchen ready: the order is not delivered yet', r.status === 200 && r.data.delivered === false && part.status === 'active', r);
  check('only that kitchen\'s items are marked ready', !!part.items.find(i => i.name === 'Ice Cream').ready_at && !part.items.find(i => i.name === 'Crispy Wings').ready_at, part.items);
  const cooked = part.items.find(i => i.name === 'Ice Cream');
  r = await A.patch(`/api/orders/${orderId}/cancel-item`, { item_id: cooked.id });
  check('food the kitchen marked ready cannot be cancelled without approval, even while the order is fresh', r.status === 403 && r.data.code === 'cancel_needs_approval' && r.data.why === 'ready', r);
  r = await A.patch(`/api/orders/${orderId}/cancel`, {});
  check('nor can the round while part of it is ready', r.status === 403 && r.data.why === 'ready', r);

  r = await A.post('/api/orders', { table_id: 'T1', items: [line(cream)] });
  check('more of a ready item reopens it for its kitchen', r.status === 200 && r.data.items.find(i => i.name === 'Ice Cream').ready_at === null, r.data);
  r = await A.patch(ready, { kitchen_id: ice.id });
  check('the ice cream kitchen finishes again', r.status === 200 && r.data.delivered === false, r);
  r = await A.patch(ready, { kitchen_id: food.id });
  check('when the last kitchen is ready the order is delivered', r.status === 200 && r.data.delivered === true && r.data.order.status === 'delivered', r);
  r = await A.get('/api/tables');
  check('and the table waits for the bill', r.data.find(x => x.id === 'T1').status === 'waiting_bill', r.data);

  r = await A.del(`/api/kitchens/${food.id}`);
  check('the main kitchen cannot be deleted while others exist', r.status === 400, r);
  r = await A.patch(`/api/kitchens/${ice.id}/main`, {});
  check('another kitchen becomes the main one', r.status === 200 && r.data.filter(k => k.is_main === 1).length === 1 && r.data.find(k => k.id === ice.id).is_main === 1, r);
  r = await A.del(`/api/kitchens/${food.id}`);
  check('a kitchen that is not the main one can be deleted', r.status === 200, r);

  await R.patch(`/api/root/restaurants/${X.id}`, { limits: { max_kitchens: 1 } });
  r = await A.post('/api/kitchens', { name: 'Drinks' });
  check('the plan limit on kitchens is enforced', r.status === 403 && r.data.code === 'plan_limit', r);

  r = await A.del(`/api/kitchens/${ice.id}`);
  check('the only kitchen can be deleted', r.status === 200, r);
  r = await A.get('/api/menu');
  check('its items fall back to no kitchen', r.data.find(m => m.id === cream.id).kitchen_id === null, r.data.find(m => m.id === cream.id));
};
