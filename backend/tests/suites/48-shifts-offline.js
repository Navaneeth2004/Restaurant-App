'use strict';
/** Suite: cash shifts (float, paid-outs, count against expected), and what a payment taken offline must prove when it finally arrives */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[shifts and offline payments]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '48');
  const A = X.A;
  const [a, b] = (await A.get('/api/menu')).data;
  const line = (m, quantity = 1) => ({ menu_item_id: m.id, name: m.name, price: m.price, quantity, note: '' });
  const sell = async (table, items = [line(a)]) => (await A.post('/api/orders', { table_id: table, items })).data;
  const billOf = async (o) => (await A.get(`/api/orders/${o.id}/bill?order_type=dine_in`)).data.total;
  const changes = async () => (await A.get('/api/orders/log/changes')).data;

  r = await A.get('/api/shifts/current');
  check('no shift is open at first', r.status === 200 && r.data === null, r);
  const early = await sell('T1');
  r = await A.patch(`/api/orders/${early.id}/close`, { payment_method: 'cash', order_ids: [early.id] });
  check('bills close without a shift unless the owner asks for one', r.status === 200, r);

  // opening
  r = await A.post('/api/shifts/open', { opening_float: 500 });
  check('opening a shift needs an approval PIN', r.status === 403, r);
  r = await A.post('/api/shifts/open', { opening_float: -5, pin: X.pin });
  check('the float cannot be negative', r.status === 400, r);
  r = await A.post('/api/shifts/open', { opening_float: 500, pin: X.pin });
  check('an admin opens a shift with a float', r.status === 201 && r.data.opening_float === 500 && r.data.closed_at === null, r);
  const shiftId = r.data.id;
  r = await A.post('/api/shifts/open', { opening_float: 100, pin: X.pin });
  check('a second shift cannot be opened at the same time', r.status === 409 && r.data.code === 'shift_open', r);

  // cash that comes in
  const o1 = await sell('T2');
  const t1 = await billOf(o1);
  r = await A.patch(`/api/orders/${o1.id}/close`, { payment_method: 'cash', amount_paid: t1 + 100, change_amount: 100, order_ids: [o1.id] });
  check('a cash bill closes', r.status === 200, r);
  const o2 = await sell('T3', [line(a, 2), line(b)]);
  const t2 = await billOf(o2);
  r = await A.patch(`/api/orders/${o2.id}/close`, { payment_method: 'split', amount_paid: t2, payment_details: [{ method: 'cash', amount: 50 }, { method: 'upi', amount: t2 - 50 }], order_ids: [o2.id] });
  check('and a split bill', r.status === 200, r);
  const o3 = await sell('T4');
  const t3 = await billOf(o3);
  r = await A.patch(`/api/orders/${o3.id}/close`, { payment_method: 'upi', amount_paid: t3, order_ids: [o3.id] });
  check('and a UPI bill, which never touches the drawer', r.status === 200, r);

  r = await A.post('/api/shifts/move', { kind: 'out', amount: 80, reason: 'x', pin: X.pin });
  check('a paid-out needs a reason', r.status === 400, r);
  r = await A.post('/api/shifts/move', { kind: 'out', amount: 80, reason: 'Ice for the bar', pin: '0000' });
  check('and an approval PIN', r.status === 403, r);
  r = await A.post('/api/shifts/move', { kind: 'out', amount: 80, reason: 'Ice for the bar', pin: X.pin });
  check('an admin records a paid-out', r.status === 200 && r.data.paid_out === 80, r);
  r = await A.post('/api/shifts/move', { kind: 'in', amount: 20, reason: 'Float top-up', pin: X.pin });
  check('and a paid-in', r.status === 200 && r.data.paid_in === 20, r);

  const expected = Math.round((500 + t1 + 50 + 20 - 80) * 100) / 100;
  r = await A.get('/api/shifts/current');
  check('the drawer should hold the float + cash bills (minus change, cash part of splits only) + paid-in - paid-out',
    r.status === 200 && Math.abs(r.data.expected_cash - expected) < 0.01 && r.data.moves.length === 2, { got: r.data, expected });
  check('and the bill closed before the shift is not counted', Math.abs(r.data.cash_sales - (t1 + 50)) < 0.01, r.data);

  // closing
  r = await A.post('/api/shifts/close', { counted_cash: 100, pin: '0000' });
  check('closing needs an approval PIN', r.status === 403, r);
  r = await A.post('/api/shifts/close', { counted_cash: 'lots', pin: X.pin });
  check('and a counted amount', r.status === 400, r);
  r = await A.post('/api/shifts/close', { counted_cash: expected - 20, pin: X.pin, note: 'Short on coins' });
  check('closing records what was counted and the difference', r.status === 200 && r.data.closed_at && r.data.difference === -20 && Math.abs(r.data.expected_cash - expected) < 0.01, r);
  r = await A.post('/api/shifts/close', { counted_cash: 0, pin: X.pin });
  check('a closed shift cannot be closed again', r.status === 409, r);
  r = await A.get('/api/shifts');
  check('the admin sees the history with the difference', r.status === 200 && r.data.some(s => s.id === shiftId && s.difference === -20 && s.note === 'Short on coins'), r);

  // shift required
  r = await A.put('/api/settings', { require_open_shift: 'true' });
  check('the owner can require an open shift', r.status === 200, r);
  const o4 = await sell('T5');
  r = await A.patch(`/api/orders/${o4.id}/close`, { payment_method: 'cash', order_ids: [o4.id] });
  check('a bill then cannot close without one', r.status === 409 && r.data.code === 'shift_required', r);
  await A.post('/api/shifts/open', { opening_float: 0, pin: X.pin });
  r = await A.patch(`/api/orders/${o4.id}/close`, { payment_method: 'cash', order_ids: [o4.id] });
  check('with a shift open it closes', r.status === 200, r);

  // a payment taken offline
  const o5 = await sell('T6');
  const t5 = await billOf(o5);
  const when = new Date(Date.now() - 20 * 60000).toISOString();
  r = await A.patch(`/api/orders/${o5.id}/close`, { payment_method: 'cash', expect_total: t5 + 10, offline_at: when, order_ids: [o5.id] });
  check('a payment for a different total than the guest was shown is refused', r.status === 409 && r.data.code === 'total_changed', r);
  r = await A.get(`/api/orders/table/T6/all`);
  check('and the table stays open', r.data.some(o => o.status !== 'closed'), r.data);
  r = await A.patch(`/api/orders/${o5.id}/close`, { payment_method: 'cash', expect_total: t5, offline_at: when, order_ids: [o5.id] });
  check('with the right total it closes', r.status === 200, r);
  r = await A.patch(`/api/orders/${o5.id}/close`, { payment_method: 'cash', expect_total: t5, offline_at: when, order_ids: [o5.id] });
  check('sending it twice is harmless', r.status === 200 && r.data.note, r);
  let log = await changes();
  check('the log keeps when the guest really paid', log.some(e => e.kind === 'offline_close' && e.detail.paid_at === when), log.slice(0, 3));
  const o6 = await sell('T7');
  r = await A.patch(`/api/orders/${o6.id}/close`, { payment_method: 'cash', offline_at: new Date(Date.now() + 86400000).toISOString(), order_ids: [o6.id] });
  log = await changes();
  check('a time in the future is not believed', r.status === 200 && !log.some(e => e.kind === 'offline_close' && e.order_id === o6.id), log.slice(0, 3));

  // a print reported late
  const o7 = await sell('T8');
  const printedAt = new Date(Date.now() - 5 * 60000).toISOString();
  r = await A.post(`/api/orders/${o7.id}/bill-printed`, { at: printedAt });
  log = await changes();
  check('a print reported late keeps the time it happened', r.status === 200 && log.some(e => e.kind === 'print' && e.order_id === o7.id && e.detail.printed_at === printedAt), log.slice(0, 3));

  // the closing email carries the cash shifts
  await A.put('/api/settings', { report_email_to: 'ops48@test.example', tz_offset_min: '0' });
  r = await A.post('/api/reports/daily-email/test');
  const mail = t.mailer.outbox.filter(m => m.to === 'ops48@test.example').pop();
  check('the closing email lists the shift that was closed, with its difference', r.status === 200 && mail && /Cash shifts:/.test(mail.text) && /short by .*20\.00/.test(mail.text), mail);
  check('and says a shift is still open', mail && /A shift is still open/.test(mail.text), mail);
};
