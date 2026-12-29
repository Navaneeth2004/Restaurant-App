'use strict';
/** Suite: orders that were queued on a phone while offline (duplicate guard + "table changed" check) */
module.exports = async (t) => {
  const { check } = t;
  const A = t.S.shopA;
  const menu = await A.get('/api/menu');
  const item = menu.data[0];
  const other = menu.data[1];
  const line = (m, quantity = 1) => ({ menu_item_id: m.id, name: m.name, price: m.price, quantity, note: '' });
  const items = async (tableId) => ((await A.get(`/api/orders/table/${tableId}`)).data || {}).items || [];
  const qty = async (tableId) => (await items(tableId)).reduce((n, i) => n + i.quantity, 0);
  let r;

  console.log('\n[orders queued while offline]');
  const rid = 'offline-aaaa-0001';
  r = await A.post('/api/orders', { table_id: 'T2', items: [line(item, 2)], request_id: rid, expect: { session_id: null } });
  check('an offline order is applied once', r.status === 201 && await qty('T2') === 2, r);
  r = await A.post('/api/orders', { table_id: 'T2', items: [line(item, 2)], request_id: rid, expect: { session_id: null } });
  check('the same request again is answered, not applied twice', r.status === 200 && await qty('T2') === 2, r);

  const sid = (await A.get('/api/orders/table/T2')).data.session_id;
  const rid2 = 'offline-aaaa-0002';
  r = await A.post('/api/orders', { table_id: 'T2', items: [line(other)], request_id: rid2, expect: { session_id: sid } });
  check('an order for the same visit is added', r.status === 200 && await qty('T2') === 3, r);

  r = await A.post('/api/orders', { table_id: 'T2', items: [line(other)], request_id: 'offline-aaaa-0003', expect: { session_id: null } });
  check('an order that thinks the table was empty is refused when it is now busy', r.status === 409 && r.data.code === 'table_changed', r);
  check('and nothing was added', await qty('T2') === 3);

  r = await A.post('/api/orders', { table_id: 'T2', items: [line(other)], request_id: 'offline-aaaa-0003', expect: { session_id: null, force: true } });
  check('the waiter can choose "send anyway"', r.status === 200 && await qty('T2') === 4, r);

  const orderId = (await A.get('/api/orders/table/T2')).data.id;
  await A.patch(`/api/orders/${orderId}/cancel`);
  r = await A.post('/api/orders', { table_id: 'T2', items: [line(item)], request_id: 'offline-aaaa-0004', expect: { session_id: sid } });
  check('an order for a visit that has ended is refused', r.status === 409 && r.data.code === 'table_changed', r);

  r = await A.post('/api/orders', { table_id: 'T2', items: [line(item)], request_id: rid2, expect: { session_id: sid } });
  check('a request remembered earlier still answers after the table changed', r.status === 200, r);
  check('without creating anything', (await items('T2')).length === 0);

  r = await A.post('/api/orders', { table_id: 'T2', items: [line(item)] });
  check('orders without the new fields work as before', r.status === 201, r);
  await A.patch(`/api/orders/${(await A.get('/api/orders/table/T2')).data.id}/cancel`);
};
