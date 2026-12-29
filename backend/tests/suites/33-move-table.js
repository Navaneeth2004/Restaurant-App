'use strict';
/** Suite: move a visit to another table, merge two visits */
module.exports = async (t) => {
  const { check } = t;
  const A = t.S.shopA;
  const menu = await A.get('/api/menu'); 
  const wings = menu.data.find(m => m.name === 'Crispy Wings');
  const fries = menu.data.find(m => m.name !== 'Crispy Wings');
  const line = (m) => ({ menu_item_id: m.id, name: m.name, price: m.price, quantity: 1 });
  await A.post('/api/parcel/slot', { customer_name: 'A' });
  let r;

  console.log('\n[move and merge tables]');
  await A.post('/api/orders', { table_id: 'T5', items: [line(wings)] });
  r = await A.get('/api/orders/table/T5'); const first = r.data;
  r = await A.post('/api/orders/move-table', { from_table_id: 'T5', to_table_id: 'T6' });
  check('move to an empty table is a transfer', r.status === 200 && r.data.mode === 'transfer' && r.data.to.id === 'T6', r);
  r = await A.get('/api/tables');
  check('old table empty, new table occupied',
    r.data.find(x => x.id === 'T5').status === 'empty' && r.data.find(x => x.id === 'T6').status === 'occupied');
  r = await A.get('/api/orders/table/T6/all');
  check('the round (and its id) moved with the visit', r.data.length === 1 && r.data[0].id === first.id, r.data);

  await A.post('/api/orders', { table_id: 'T7', items: [line(fries)] });
  r = await A.post('/api/orders/move-table', { from_table_id: 'T7', to_table_id: 'T6' });
  check('move onto an occupied table is a merge', r.status === 200 && r.data.mode === 'merge', r);
  r = await A.get('/api/orders/table/T6/all');
  check('one visit, two rounds', r.data.length === 2 && r.data[0].session_id === r.data[1].session_id, r.data);
  r = await A.get('/api/tables');
  check('merged-away table is empty', r.data.find(x => x.id === 'T7').status === 'empty');

  r = await A.post('/api/orders/move-table', { from_table_id: 'T6', to_table_id: 'T6' });
  check('same table refused', r.status === 400, r);
  r = await A.post('/api/orders/move-table', { from_table_id: 'T7', to_table_id: 'T5' });
  check('an empty table cannot be moved', r.status === 409, r);
  r = await A.post('/api/orders/move-table', { from_table_id: 'T6', to_table_id: 'P1' });
  check('parcel slots refused', r.status === 400, r);

  r = await A.get('/api/orders/table/T6/all');
  r = await A.patch(`/api/orders/${r.data[1].id}/close`, { payment_method: 'cash' });
  check('merged visit closes as one bill', r.status === 200, r);
  r = await A.get('/api/tables');
  check('table free after paying', r.data.find(x => x.id === 'T6').status === 'empty');
};
