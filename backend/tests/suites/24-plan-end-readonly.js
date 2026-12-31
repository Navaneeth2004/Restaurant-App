'use strict';
/** Suite: after "Plan ends" (ENFORCE_TRIAL on) login works but the restaurant is read-only */
const cfg = require('../../src/config/env');
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client, anon } = t;
  let r;

  console.log('\n[plan end: read-only mode]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '25');
  const restaurant = `/api/root/restaurants/${X.id}`;
  const DAY = 86400000;
  const past = new Date(Date.now() - DAY).toISOString();
  const addCategory = (name) => X.A.post('/api/categories', { name });

  r = await X.A.post('/api/kiosk/ensure-token', { table_id: 'T1' });
  const token = r.data.token;
  await R.patch(restaurant, { trial_ends_at: past });
  r = await addCategory('Before');
  check('with ENFORCE_TRIAL off an ended plan changes nothing', r.status === 201, r);

  const saved = { enforce: cfg.ENFORCE_TRIAL, grace: cfg.PLAN_GRACE_DAYS, lock: cfg.PLAN_LOCK_HOUR, contact: cfg.SUPPORT_CONTACT };
  try {
    cfg.ENFORCE_TRIAL = true;
    cfg.PLAN_GRACE_DAYS = 0;
    cfg.SUPPORT_CONTACT = 'help@test.example';

    r = await X.A.get('/api/tables');
    check('reading still works', r.status === 200, r);
    r = await addCategory('After');
    check('writes are refused with subscription_ended', r.status === 403 && r.data.code === 'subscription_ended', r);
    r = await X.A.post('/api/orders', { table_id: 'T1', items: [] });
    check('so is taking an order', r.status === 403 && r.data.code === 'subscription_ended', r);
    r = await X.A.post('/api/backup/restore', {});
    check('and restoring a backup', r.status === 403 && r.data.code === 'subscription_ended', r);

    r = await X.A.get('/api/backup/download');
    check('backup download is allowed', r.status === 200 && Buffer.isBuffer(r.data), r.status);
    r = await X.A.get('/api/export/revenue?tz_offset_min=330');
    check('export is allowed', r.status === 200, r);
    r = await X.A.post('/api/bug-report', { title: 'Extend my plan', description: 'Please', category: 'subscription' });
    check('tickets are allowed ("Request extension")', r.status === 201, r);
    r = await X.A.post('/api/staff/check-pin', { pin: X.pin });
    check('the admin PIN check is allowed', r.status === 200 && r.data.valid === true, r);
    r = await X.A.post('/api/staff/session/validate', { staffId: X.login.id, sessionToken: X.login.sessionToken });
    check('the heartbeat is allowed', r.status === 200 && r.data.valid === true, r);
    r = await X.A.post('/api/notifications/read', { all: true });
    check('reading notifications is allowed', r.status === 200, r);
    r = await X.A.post('/api/staff/logout', { staffId: X.login.id, sessionToken: X.login.sessionToken });
    check('logout is allowed', r.status === 200, r);
    r = await X.A.post('/api/staff/verify', { pin: X.pin });
    check('PIN login is allowed', r.status === 200, r);

    r = await X.A.get('/api/auth/device/status');
    check('the device status carries the end date and contact for the full-screen notice',
      r.data.linked === true && r.data.plan_ended.ended_at === past && r.data.plan_ended.contact === 'help@test.example', r.data);
    r = await anon.get(`/api/kiosk/${token}/menu`);
    check('the customer QR menu can still be read', r.status === 200, r);
    r = await anon.post(`/api/kiosk/${token}/order`, { items: [{ menu_item_id: 1, quantity: 1 }] });
    check('but nothing can be ordered from it', r.status === 403 && r.data.code === 'subscription_ended', r);

    cfg.PLAN_GRACE_DAYS = 2;
    r = await addCategory('Grace');
    check('grace days keep writes open', r.status === 201, r);
    r = await X.A.get('/api/auth/device/status');
    check('inside the grace days the status says when read-only starts, and is not read-only yet',
      !r.data.plan_ended && r.data.plan_grace.ended_at === past && r.data.plan_grace.read_only_at === new Date(Date.parse(past) + 2 * DAY).toISOString(), r.data);
    const titles = async () => (await X.A.get('/api/notifications')).data.items;
    let items = await titles();
    check('the bell says the plan ended and until when work can go on',
      items.some(i => i.title === 'Your plan has ended' && /keep working until \d{4}-\d{2}-\d{2}/.test(i.body) && /read-only/.test(i.body)), items);
    check('and warns that read-only starts soon', items.some(i => i.title === 'Read-only mode starts soon' && /1 day left/.test(i.body)), items);
    await titles();
    check('each grace notice is written once', (await titles()).filter(i => i.title === 'Your plan has ended' || i.title === 'Read-only mode starts soon').length === 2);
    cfg.PLAN_LOCK_HOUR = 4;
    r = await X.A.get('/api/auth/device/status');
    const stop = new Date(r.data.plan_grace.read_only_at);
    check('read-only waits for the lock hour, never the middle of service', stop.getHours() === 4 && stop.getMinutes() === 0 && stop.getTime() >= Date.parse(past) + 2 * DAY && stop.getTime() < Date.parse(past) + 3 * DAY, r.data);
    cfg.PLAN_LOCK_HOUR = -1;
    cfg.PLAN_GRACE_DAYS = 0;
    r = await X.A.get('/api/auth/device/status');
    check('once the grace days are over the status is read-only and carries no grace', !!r.data.plan_ended && !r.data.plan_grace, r.data);
    items = await titles();
    check('the bell then says the app is read-only', items.some(i => i.title === 'Your plan has ended' && /now read-only/.test(i.body)), items);
    await R.patch(restaurant, { plan: 'standard' });
    r = await addCategory('Standard');
    check('any plan can end, not only the trial', r.status === 403 && r.data.code === 'subscription_ended', r);

    await R.patch(restaurant, { trial_ends_at: new Date(Date.now() + 5 * DAY).toISOString() });
    r = await addCategory('Extended');
    check('extending the end date reopens writes at once', r.status === 201, r);
    await R.patch(restaurant, { trial_ends_at: past });
    await R.patch(restaurant, { trial_ends_at: null });
    r = await addCategory('Forever');
    check('an empty end date means the plan never ends', r.status === 201, r);

    await R.patch(restaurant, { trial_ends_at: past });
    r = await X.A.post('/api/auth/device/unlink', { pin: X.pin });
    check('a device can still be unlinked', r.status === 200, r);
  } finally {
    cfg.ENFORCE_TRIAL = saved.enforce; cfg.PLAN_GRACE_DAYS = saved.grace; cfg.PLAN_LOCK_HOUR = saved.lock; cfg.SUPPORT_CONTACT = saved.contact;
  }
};
