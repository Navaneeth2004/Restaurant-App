'use strict';
/** Suite: hold and fire (a held line is not cooked until fired) and the order-ready screen for customers */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[hold and fire, ready screen]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '58');
  const A = X.A;
  const [a, b] = (await A.get('/api/menu')).data;
  const line = (m, extra = {}) => ({ menu_item_id: m.id, name: m.name, price: m.price, quantity: 1, note: '', ...extra });
  const kitchen = (await A.post('/api/kitchens', { name: 'Food' })).data;

  r = await A.post('/api/orders', { table_id: 'T1', items: [line(a), line(b, { hold: true })] });
  const order = r.data;
  check('hold: a line can be held when ordering', r.status === 201 && order.items.find(i => i.menu_item_id === b.id).held === 1 && order.items.find(i => i.menu_item_id === a.id).held === 0, order);

  r = await A.patch(`/api/orders/${order.id}/ready`, { kitchen_id: kitchen.id });
  const held = r.data.order.items.find(i => i.menu_item_id === b.id);
  check('hold: the kitchen cannot mark a held line ready, and the order stays open', r.data.delivered === false && !held.ready_at && !!r.data.order.items.find(i => i.menu_item_id === a.id).ready_at, r.data);

  r = await A.patch(`/api/orders/${order.id}/fire`, { item_ids: [held.id] });
  const fired = r.data.items.find(i => i.id === held.id);
  check('fire: the held line is released', r.status === 200 && fired.held === 0 && !!fired.fired_at, r.data);
  r = await A.patch(`/api/orders/${order.id}/fire`, {});
  check('fire: nothing left to fire is refused', r.status === 409, r);

  r = await A.patch(`/api/orders/${order.id}/ready`, { kitchen_id: kitchen.id });
  check('fire: once cooked the order is delivered as usual', r.data.delivered === true, r.data);

  // customers' ready screen: only parcel tokens, behind a secret link
  r = await A.post('/api/kiosk/ready-token', {});
  check('ready screen: the owner gets a link', r.status === 200 && r.data.token.length > 20, r);
  const token = r.data.token;
  r = await A.post('/api/kiosk/ready-token', {});
  check('ready screen: asking again gives the same link', r.data.token === token, r);
  const anon = new Client(base);
  r = await anon.get('/api/kiosk/deadbeef00' + 'x'.repeat(30) + '/ready');
  check('ready screen: a wrong link shows nothing', r.status === 404, r);

  const slot = (await A.post('/api/parcel/slot', { customer_name: 'Sam' })).data;
  const pid = slot.table_id || slot.id;
  r = await A.post('/api/orders', { table_id: pid, items: [line(a)] });
  const parcel = r.data;
  r = await anon.get(`/api/kiosk/${token}/ready`);
  check('ready screen: a parcel being made is "preparing"', r.status === 200 && r.data.preparing.includes(pid) && !r.data.ready.includes(pid) && !('items' in r.data), r.data);
  await A.patch(`/api/orders/${parcel.id}/ready`, { kitchen_id: kitchen.id });
  r = await anon.get(`/api/kiosk/${token}/ready`);
  check('ready screen: once cooked it is "ready"', r.data.ready.includes(pid) && !r.data.preparing.includes(pid), r.data);
  r = await A.post('/api/kiosk/ready-token', { renew: true });
  check('ready screen: a new link replaces the old', r.data.token !== token, r);
  r = await anon.get(`/api/kiosk/${token}/ready`);
  check('ready screen: the old link stops working', r.status === 404, r);
};
