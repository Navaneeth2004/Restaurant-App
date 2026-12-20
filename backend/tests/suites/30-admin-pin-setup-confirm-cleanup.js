'use strict';
/** Suite: admin PIN for staff changes, a paired device makes its own account, root password window, log clean-up */
const cfg = require('../../src/config/env');
const central = require('../../src/db/central');
const audit = require('../../src/repositories/central/audit.repo');
const cleanup = require('../../src/services/maintenance/cleanup');
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[admin PIN, own account after pairing, root password, clean-up]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '30');
  const A = X.A;

  // ── adding staff and changing a PIN need the admin PIN ──
  r = await A.post('/api/staff', { name: 'Ann', pin: '5937', role: 'waiter' });
  check('adding staff without the admin PIN is refused', r.status === 403, r);
  r = await A.post('/api/staff', { name: 'Ann', pin: '5937', role: 'waiter', admin_pin: '1357' });
  check('a wrong admin PIN is refused', r.status === 403, r);
  r = await A.post('/api/staff', { name: 'Ann', pin: '5937', role: 'waiter', admin_pin: X.pin });
  check('with the admin PIN the member is added', r.status === 201, r);
  const ann = r.data.id;
  r = await A.put(`/api/staff/${ann}`, { pin: '8264' });
  check('changing a PIN without the admin PIN is refused', r.status === 403, r);
  r = await A.put(`/api/staff/${ann}`, { pin: '8264', admin_pin: X.pin });
  check('changing a PIN with the admin PIN works', r.status === 200, r);
  r = await A.put(`/api/staff/${ann}`, { role: 'kitchen' });
  check('other changes (not the PIN) need no extra PIN', r.status === 200, r);

  // ── a device joined with a pairing code makes its own account ──
  r = await A.post('/api/auth/pairing-code', { role_lock: 'kitchen' });
  const P = new Client(base);
  r = await P.post('/api/auth/device/pair', { code: r.data.code });
  check('pairing a device', r.status === 200 && r.data.linked, r);
  r = await P.get('/api/auth/device/status');
  check('a paired device is told to set up its account', r.data.linked === true && r.data.needs_setup === true, r.data);
  r = await P.post('/api/staff/setup', { name: '  ', pin: '7351' });
  check('a name is required', r.status === 400, r);
  r = await P.post('/api/staff/setup', { name: 'Kit', pin: '1111' });
  check('a weak PIN is refused', r.status === 400, r);
  r = await P.post('/api/staff/setup', { name: 'Kit', pin: '8264' });
  check('a PIN somebody already uses is refused', r.status === 409, r);
  r = await P.post('/api/staff/setup', { name: 'Kit', pin: '7351' });
  check('name + PIN make the account and sign in (role from the code)', r.status === 200 && r.data.role === 'kitchen' && r.data.name === 'Kit' && !!r.data.sessionToken, r);
  r = await P.get('/api/auth/device/status');
  check('set-up is over for that device', r.data.needs_setup === undefined, r.data);
  r = await P.post('/api/staff/setup', { name: 'Again', pin: '2580' });
  check('only one account per code', r.status === 403, r);
  r = await A.post('/api/staff/setup', { name: 'Sneaky', pin: '2580' });
  check('a device that was not paired cannot create accounts', r.status === 403, r);

  // ── root password window ──
  const Q = new Client(base);
  await t.rootLogin(Q, { confirm: false });
  const restaurant = `/api/root/restaurants/${X.id}`;
  r = await Q.patch(restaurant, { notes: 'private' });
  check('name and notes need no password', r.status === 200, r);
  r = await Q.patch(restaurant, { plan: 'standard' });
  check('a plan change needs the root password first', r.status === 403 && r.data.code === 'root_password_required', r);
  r = await Q.post(`${restaurant}/suspend`, { reason: 'x' });
  check('so does suspending', r.status === 403 && r.data.code === 'root_password_required', r);
  r = await Q.post(`${restaurant}/revoke-devices`);
  check('and revoking devices', r.status === 403 && r.data.code === 'root_password_required', r);
  r = await Q.post('/api/root/confirm', { password: 'wrong-password' });
  check('a wrong root password does not open the window', r.status === 403, r);
  r = await Q.post('/api/root/confirm', { password: t.ROOT.password });
  check('the right one does', r.status === 200 && r.data.minutes === 5, r);
  r = await Q.patch(restaurant, { plan: 'standard' });
  check('the plan change now works', r.status === 200, r);
  r = await Q.post(`${restaurant}/suspend`, { reason: 'x' });
  check('suspending now works', r.status === 200, r);
  r = await Q.post(`${restaurant}/activate`);
  check('and reopening', r.status === 200, r);

  // ── ticket paging and clean-up ──
  r = await Q.get('/api/root/tickets/count?status=active');
  check('the ticket count answers a whole number', r.status === 200 && Number.isInteger(r.data.total), r);
  r = await A.post('/api/bug-report', { title: 'Old one', description: 'Resolved long ago' });
  const ticketId = r.data.ticket_id;
  await Q.patch(`/api/root/tickets/${ticketId}`, { status: 'resolved' });
  const old = new Date(Date.now() - 400 * 86400000).toISOString();
  central.prepare('UPDATE tickets SET resolved_at = ?, updated_at = ? WHERE id = ?').run(old, old, ticketId);
  audit.insert({ at: old, ownerId: null, ownerPhone: null, ownerEmail: null, action: 'old.test.entry', target: null, detail: null, ip: null });

  const saved = { audit: cfg.AUDIT_RETENTION_DAYS, tickets: cfg.TICKET_RETENTION_DAYS };
  try {
    cfg.AUDIT_RETENTION_DAYS = 0; cfg.TICKET_RETENTION_DAYS = 0;
    const kept = cleanup.run();
    check('retention 0 keeps everything', kept.audit === 0 && kept.tickets === 0, kept);
    cfg.AUDIT_RETENTION_DAYS = 90; cfg.TICKET_RETENTION_DAYS = 180;
    const out = cleanup.run();
    check('old audit entries and finished tickets are removed', out.audit >= 1 && out.tickets >= 1, out);
  } finally { cfg.AUDIT_RETENTION_DAYS = saved.audit; cfg.TICKET_RETENTION_DAYS = saved.tickets; }
  r = await Q.get('/api/root/audit?q=old.test.entry');
  check('the old audit entry is gone', r.status === 200 && r.data.length === 0, r.data);
  r = await Q.get(`/api/root/tickets/${ticketId}`);
  check('the old ticket is gone', r.status === 404, r);
};
