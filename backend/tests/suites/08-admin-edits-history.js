'use strict';
/** Suite: admin edits & history */
module.exports = async (t) => {
  const { A, check } = t;
  let r;

  console.log('\n[admin edits & history]');
  r = await A.get('/api/orders/history');
  const closedUpi = r.data.find(o => o.payment_method === 'upi');
  r = await A.patch(`/api/orders/${closedUpi.id}/payment`, { payment_method: 'cash', amount_paid: 50 });
  check('edit payment needs the admin PIN', r.status === 403, r);
  r = await A.patch(`/api/orders/${closedUpi.id}/payment`, { payment_method: 'cash', amount_paid: 50, pin: 'wrong' });
  check('edit payment with a wrong PIN is refused', r.status === 403, r);
  r = await A.patch(`/api/orders/${closedUpi.id}/payment`, { payment_method: 'cash', amount_paid: 50, pin: '4826', created_at: '2020-01-01T10:00:00.000Z' });
  check('a bill\'s date cannot be changed', r.status === 400, r);
  r = await A.patch(`/api/orders/${closedUpi.id}/payment`, { payment_method: 'cash', amount_paid: 50, pin: '4826' });
  check('edit payment', r.status === 200 && r.data.success, r);
  r = await A.post('/api/orders/delete-records', { order_ids: [closedUpi.id], pin: 'wrong' });
  check('delete history needs admin PIN', r.status === 403);
  r = await A.post('/api/orders/delete-records', { order_ids: [closedUpi.id], pin: '4826' });
  check('deleting needs a reason', r.status === 400, r);
  r = await A.post('/api/orders/delete-records', { order_ids: [closedUpi.id], pin: '4826', reason: 'Test bill rung by mistake' });
  check('delete closed visit', r.status === 200 && r.data.deleted_ids.length === 1, r);
  r = await A.get('/api/orders/log/deleted');
  check('audit log keeps a copy, with the reason', r.data.length === 1 && r.data[0].items.length === 2 && r.data[0].reason === 'Test bill rung by mistake', r.data);
};
