'use strict';
/** Suite: after the plan lock a phone may still send what it saved before the lock, within a window; nothing else, and nothing the phone's clock alone can open */
const cfg = require('../../src/config/env');
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[plan lock: offline work saved before it]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '61');
  const A = X.A;
  const restaurant = `/api/root/restaurants/${X.id}`;
  const DAY = 86400000;
  const cat = (await A.get('/api/categories')).data[0].id;
  const item = (await A.post('/api/menu', { category_id: cat, name: 'Tea', price: 40, tax_mode: 'none' })).data;
  const line = [{ menu_item_id: item.id, name: item.name, price: item.price, quantity: 1, note: '' }];

  const open = (await A.post('/api/orders', { table_id: 'T1', items: line })).data;
  const saved = Date.now() - 3600_000;
  const at = { 'x-queued-at': String(saved) };

  const keep = { enforce: cfg.ENFORCE_TRIAL, grace: cfg.PLAN_GRACE_DAYS, lock: cfg.PLAN_LOCK_HOUR };
  try {
    cfg.ENFORCE_TRIAL = true; cfg.PLAN_GRACE_DAYS = 0; cfg.PLAN_LOCK_HOUR = -1;
    await R.patch(restaurant, { trial_ends_at: new Date(Date.now() - 600_000).toISOString() });   // the lock came 10 minutes ago

    r = await A.post('/api/orders', { table_id: 'T2', items: line });
    check('a live order is refused after the lock', r.status === 403 && r.data.code === 'subscription_ended', r);
    r = await A.call('POST', '/api/orders', { table_id: 'T2', items: line, request_id: 'lock-sync-order-1' }, at);
    check('an order saved before the lock is still accepted', r.status === 201, r);
    r = await A.call('POST', '/api/orders', { table_id: 'T2', items: line, request_id: 'lock-sync-order-1' }, at);
    check('and sent again it is not applied twice', r.status === 200, r);
    r = await A.call('POST', '/api/orders', { table_id: 'T3', items: line }, { 'x-queued-at': String(Date.now() + 3600_000) });
    check('a time in the future does not open the lock', r.status === 403, r);
    r = await A.call('POST', '/api/orders', { table_id: 'T3', items: line }, { 'x-queued-at': String(Date.now()) });
    check('neither does a time after the lock', r.status === 403, r);
    r = await A.call('POST', '/api/categories', { name: 'Sneaky' }, at);
    check('only the four offline actions are let through', r.status === 403, r);
    r = await A.call('PATCH', `/api/orders/${open.id}/cancel`, {}, at);
    check('a cancel is not one of them', r.status === 403, r);

    r = await A.call('PATCH', `/api/orders/${open.id}/deliver`, undefined, at);
    check('a round marked served offline is accepted', r.status === 200, r);
    r = await A.call('PATCH', `/api/orders/${open.id}/close`, { payment_method: 'cash', offline_at: new Date(saved).toISOString() }, at);
    check('so is a payment taken offline', r.status === 200, r);
    r = await A.get('/api/orders/log/changes');
    const ev = r.data.find(e => e.kind === 'offline_close' && e.detail && e.detail.after_lock);
    check('and the bill log says it was sent after the plan ended', !!ev, r.data.slice(0, 3));

    await R.patch(restaurant, { trial_ends_at: new Date(Date.now() - 9 * DAY).toISOString() });   // the lock was 9 days ago
    r = await A.call('POST', '/api/orders', { table_id: 'T3', items: line, request_id: 'lock-sync-order-2' }, { 'x-queued-at': String(Date.now() - 10 * DAY) });
    check('after the 7-day window nothing more is accepted', r.status === 403 && r.data.code === 'subscription_ended', r);
  } finally {
    Object.assign(cfg, { ENFORCE_TRIAL: keep.enforce, PLAN_GRACE_DAYS: keep.grace, PLAN_LOCK_HOUR: keep.lock });
  }

  // an order saved more than 7 days ago could be a repeat of one the server has already forgotten
  await R.patch(restaurant, { trial_ends_at: null });
  r = await A.call('POST', '/api/orders', { table_id: 'T4', items: line, request_id: 'too-old-order-1' }, { 'x-queued-at': String(Date.now() - 8 * DAY) });
  check('an order saved over 7 days ago is refused, not guessed at', r.status === 409 && r.data.code === 'queue_too_old', r);
  r = await A.call('POST', '/api/orders', { table_id: 'T4', items: line, request_id: 'recent-order-1' }, { 'x-queued-at': String(Date.now() - 2 * DAY) });
  check('one saved 2 days ago is fine', r.status === 201, r);
};
