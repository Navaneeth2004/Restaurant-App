'use strict';
/** Suite: the supervisor role, who may approve what, cancels that need approval, who-did-what on orders, and the control report */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[supervisor and control]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '47');
  const A = X.A;
  const menu = (await A.get('/api/menu')).data;
  const [a, b] = menu;
  const line = (m, quantity = 1) => ({ menu_item_id: m.id, name: m.name, price: m.price, quantity, note: '' });
  const as = (pin) => A.post('/api/staff/verify', { pin });
  const changes = async () => (await A.get('/api/orders/log/changes')).data;
  const day = new Date().toISOString().slice(0, 10);

  // the role
  r = await A.post('/api/staff', { name: 'Priya', pin: '5826', role: 'supervisor', admin_pin: X.pin });
  check('a supervisor can be added', r.status === 201 && r.data.role === 'supervisor', r);
  r = await A.post('/api/staff', { name: 'Wally', pin: '7391', role: 'waiter', admin_pin: X.pin });
  check('and a waiter', r.status === 201, r);
  r = await A.post('/api/staff', { name: 'Nobody', pin: '9164', role: 'manager', admin_pin: X.pin });
  check('an unknown role is refused', r.status === 400, r);

  // a supervisor works the floor but is not an admin
  r = await as('5826');
  check('a supervisor logs in', r.status === 200 && r.data.role === 'supervisor', r);
  r = await A.post('/api/orders', { table_id: 'T1', items: [line(a)] });
  check('a supervisor can take an order', r.status === 201 && r.data.created_by === 'Priya', r);
  await A.patch(`/api/orders/${r.data.id}/cancel`);
  r = await A.get(`/api/reports/control?from=${day}&to=${day}&tz_offset_min=0`);
  check('but cannot open an admin report', r.status === 403, r);
  r = await A.post('/api/staff', { name: 'Sneaky', pin: '2749', role: 'admin', admin_pin: '5826' });
  check('and cannot add staff, even with their own PIN', r.status === 403, r);

  // a waiter's cancel: free while fresh, logged either way
  r = await as('7391');
  check('a waiter logs in', r.status === 200 && r.data.role === 'waiter', r);
  let o = (await A.post('/api/orders', { table_id: 'T2', items: [line(a), line(b)] })).data;
  check('the order records who took it', o.created_by === 'Wally', o);
  r = await A.patch(`/api/orders/${o.id}/cancel-item`, { item_id: o.items[0].id });
  check('a fresh order can be cancelled without approval', r.status === 200, r);
  await as(X.pin);
  let log = await changes();
  check('and the cancel is in the bill log with who did it and what it cost', log.some(e => e.kind === 'cancel' && e.by_name === 'Wally' && e.detail.value === a.price && e.detail.why === 'quick'), log);

  // strict mode: every cancel needs approval
  r = await A.put('/api/settings', { cancel_grace_seconds: '0' });
  check('the owner can make every cancel need approval', r.status === 200, r);
  await as('7391');
  r = await A.patch(`/api/orders/${o.id}/cancel`, {});
  check('a cancel then needs approval', r.status === 403 && r.data.code === 'cancel_needs_approval', r);
  r = await A.patch(`/api/orders/${o.id}/cancel`, { pin: '7391', reason: 'My own PIN' });
  check('the waiter cannot approve their own cancel', r.status === 403, r);
  r = await A.patch(`/api/orders/${o.id}/cancel`, { pin: '5826' });
  check('the approval needs a reason', r.status === 403 && r.data.code === 'cancel_needs_approval', r);
  r = await A.patch(`/api/orders/${o.id}/cancel`, { pin: '5826', reason: 'Guest left' });
  check('a supervisor can approve it', r.status === 200, r);
  await as(X.pin);
  log = await changes();
  check('the log shows who asked and who approved', log.some(e => e.kind === 'cancel' && e.by_name === 'Wally' && e.approved_by === 'Priya' && e.reason === 'Guest left'), log);

  // served food needs approval even in the default mode
  await A.put('/api/settings', { cancel_grace_seconds: '120' });
  await as('7391');
  o = (await A.post('/api/orders', { table_id: 'T3', items: [line(a), line(b)] })).data;
  await A.patch(`/api/orders/${o.id}/deliver`);
  r = await A.patch(`/api/orders/${o.id}/cancel-item`, { item_id: o.items[0].id });
  check('an order that was served needs approval to cancel', r.status === 403 && r.data.code === 'cancel_needs_approval', r);
  r = await A.patch(`/api/orders/${o.id}/cancel-item`, { item_id: o.items[0].id, pin: X.pin, reason: 'Sent back cold' });
  check('an admin can approve it too', r.status === 200, r);

  // discounts and complimentary: a supervisor is held to the owner's limits
  const sale = (await A.post('/api/orders', { table_id: 'T4', items: [line(a, 2), line(b)] })).data;
  const adjust = (body) => A.patch(`/api/orders/${sale.id}/adjust`, body);
  r = await adjust({ pin: '7391', reason: 'Regular', discount: { type: 'percent', value: 10 } });
  check('a waiter\'s own PIN cannot approve a discount', r.status === 403, r);
  r = await adjust({ pin: '5826', reason: 'Regular guest', discount: { type: 'percent', value: 10 } });
  check('a supervisor can give a discount within the limit (20% unless the owner changed it)', r.status === 200 && r.data.discount > 0, r);
  r = await adjust({ pin: '5826', reason: 'Too generous', discount: { type: 'percent', value: 50 } });
  check('but not above it', r.status === 403 && r.data.code === 'admin_required', r);
  r = await adjust({ pin: '5826', reason: 'Too generous', discount: { type: 'amount', value: 100000 } });
  check('an amount is held to the same limit', r.status === 403, r);
  r = await adjust({ pin: X.pin, reason: 'Owner\'s friend', discount: { type: 'percent', value: 50 } });
  check('an admin can give more', r.status === 200, r);
  await as(X.pin);
  r = await A.put('/api/settings', { supervisor_discount_cap: '150' });
  check('the limit must be a percent', r.status === 400, r);
  r = await A.put('/api/settings', { cancel_grace_seconds: '-5' });
  check('the free-cancel time must be a number of seconds', r.status === 400, r);
  r = await A.put('/api/settings', { supervisor_discount_cap: '60' });
  check('the owner can raise the limit', r.status === 200, r);
  await as('7391');
  r = await adjust({ pin: '5826', reason: 'Big group', discount: { type: 'percent', value: 50 } });
  check('and a supervisor can then give 50%', r.status === 200, r);
  r = await adjust({ pin: '5826', complimentary: { category: 'promotion' }, reason: 'Opening week' });
  check('a supervisor can make a bill complimentary by default', r.status === 200 && r.data.comp, r);
  r = await adjust({ pin: '5826', complimentary: null });
  check('and remove it again', r.status === 200 && !r.data.comp, r);
  await as(X.pin);
  await A.put('/api/settings', { supervisor_comp: 'false' });
  await as('7391');
  r = await adjust({ pin: '5826', complimentary: { category: 'promotion' }, reason: 'Opening week' });
  check('unless the owner switches that off', r.status === 403 && r.data.code === 'admin_required', r);
  r = await adjust({ pin: X.pin, complimentary: { category: 'promotion' }, reason: 'Opening week' });
  check('an admin still can', r.status === 200, r);
  await adjust({ pin: X.pin, complimentary: null });

  // who closed the bill, then the control report
  r = await A.patch(`/api/orders/${sale.id}/close`, { payment_method: 'cash' });
  check('the waiter closes the bill', r.status === 200, r);
  await as(X.pin);
  const hist = (await A.get(`/api/reports/history?tz_offset_min=0&limit=100`)).data;
  check('the closed bill records who took and who closed it', hist.some(o => o.id === sale.id && o.created_by === 'Wally' && o.closed_by === 'Wally'), hist.map(o => [o.created_by, o.closed_by]));
  r = await A.get(`/api/reports/control?from=${day}&to=${day}&tz_offset_min=0`);
  const wally = r.status === 200 && r.data.staff.find(s => s.name === 'Wally');
  const priya = r.status === 200 && r.data.staff.find(s => s.name === 'Priya');
  check('the control report lists what went through each person\'s hands',
    wally && wally.bills === 1 && wally.taken > 0 && wally.cancels.count >= 2 && wally.cancels.value > 0 && wally.discounts.count >= 2 && wally.discounts.value > 0 && wally.complimentary.count >= 1, r.data);
  check('it counts the approvals a supervisor gave', priya && priya.approvals >= 4, priya);
  check('and what share of the money taken was given away', wally && typeof wally.given_away === 'number' && wally.given_away_pct !== null, wally);

  // the closing email names who gave away money
  await as(X.pin);
  await A.put('/api/settings', { report_email_to: 'ops47@test.example', tz_offset_min: '0' });
  r = await A.post('/api/reports/daily-email/test');
  const mail = t.mailer.outbox.filter(m => m.to === 'ops47@test.example').pop();
  check('the closing email says who gave money away today', r.status === 200 && mail && /Given away today/.test(mail.text) && /Wally: /.test(mail.text), mail);
};
