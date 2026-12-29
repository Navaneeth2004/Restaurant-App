'use strict';
/** Suite: portion counts on menu items (auto sold out) */
module.exports = async (t) => {
  const { check } = t;
  const A = t.S.shopA;
  let r;
  console.log('\n[portion counts]');
  const items = (await A.get('/api/menu')).data;
  const alfaham = items[0];
  const other = items[1];
  const get = async (id) => (await A.get('/api/menu')).data.find(m => m.id === id);
  const line = (m, quantity = 1) => ({ menu_item_id: m.id, name: m.name, price: m.price, quantity, note: '' });
  const table = (await A.get('/api/tables')).data.find(x => x.status === 'empty' && !x.is_parcel);
  const order = async () => (await A.get(`/api/orders/table/${table.id}`)).data;

  r = await A.put(`/api/menu/${alfaham.id}`, { stock_count: 'abc' });
  check('a count that is not a whole number is refused', r.status === 400, r);
  r = await A.put(`/api/menu/${alfaham.id}`, { stock_count: '-3' });
  check('a negative count is refused', r.status === 400, r);

  r = await A.put(`/api/menu/${alfaham.id}`, { stock_count: '3', stock_start: '3' });
  check('the owner gives an item a count and a start amount', r.status === 200 && r.data.stock_count === 3 && r.data.stock_start === 3 && r.data.available === 1, r);
  check('an item without a count stays uncounted', (await get(other.id)).stock_count === null);

  await A.post('/api/orders', { table_id: table.id, items: [line(alfaham, 2)] });
  check('selling takes portions off', (await get(alfaham.id)).stock_count === 1);
  check('and the item is still on sale', (await get(alfaham.id)).available === 1);

  await A.post('/api/orders', { table_id: table.id, items: [line(alfaham, 1), line(other, 1)] });
  let a = await get(alfaham.id);
  check('the last portion makes it Sold Out', a.stock_count === 0 && a.available === 0, a);
  check('an uncounted item is not touched', (await get(other.id)).stock_count === null);

  r = await A.post('/api/orders', { table_id: table.id, items: [line(alfaham, 1)] });
  check('a sold-out counted item cannot be ordered any more', r.status === 400 && (await get(alfaham.id)).stock_count === 0, r);
  let o = await order();
  const row = o.items.find(i => i.menu_item_id === alfaham.id);
  await A.patch(`/api/orders/${o.id}/cancel-item`, { item_id: row.id });
  a = await get(alfaham.id);
  check('cancelling the line gives the portions back and puts it on sale again', a.stock_count === 3 && a.available === 1, a);

  r = await A.post('/api/menu/start-of-day');
  a = await get(alfaham.id);
  check('start of day sets counted items back to their start amount', r.status === 200 && r.data.reset >= 1 && a.stock_count === 3 && a.available === 1, { r, a });

  r = await A.put(`/api/menu/${alfaham.id}`, { stock_count: '' });
  check('clearing the count turns counting off', r.status === 200 && r.data.stock_count === null, r);
  await A.post('/api/orders', { table_id: table.id, items: [line(alfaham, 1)] });
  check('an uncounted item no longer changes', (await get(alfaham.id)).stock_count === null);

  o = await order();
  await A.patch(`/api/orders/${o.id}/cancel`);
  await A.put(`/api/menu/${alfaham.id}`, { stock_start: '' });
};
