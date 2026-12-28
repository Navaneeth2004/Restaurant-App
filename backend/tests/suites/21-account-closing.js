'use strict';
/** Suite: the owner closes the account (password + admin PIN + emailed code); root reopens it */
const { makeRestaurant, PASSWORD } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[account closing]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '21');

  r = await X.A.post('/api/auth/close-account', { password: 'wrong-password', pin: X.pin, code: '123456' });
  check('a wrong owner password refuses the close', r.status === 403, r);
  r = await X.A.post('/api/auth/close-account', { password: PASSWORD, pin: '1357', code: '123456' });
  check('a wrong admin PIN refuses the close', r.status === 403, r);
  r = await X.A.get('/api/tables');
  check('nothing changed after the refusals', r.status === 200, r);

  const waiter = await X.A.post('/api/staff', { name: 'Wally', pin: '5937', role: 'waiter', admin_pin: X.pin });
  const W = new Client(base);
  await W.post('/api/auth/owner/login', { email: X.email, password: PASSWORD });
  await W.post('/api/staff/verify', { pin: '5937' });
  r = await W.post('/api/auth/close-account', { password: PASSWORD, pin: X.pin, code: '123456' });
  check('only an admin session may close (waiter refused)', waiter.status === 201 && r.status === 403 && r.data.code === 'forbidden', r);
  r = await W.post('/api/auth/close-account/code');
  check('and only an admin may ask for the code', r.status === 403 && r.data.code === 'forbidden', r);

  r = await X.A.post('/api/auth/close-account', { password: PASSWORD, pin: X.pin });
  check('without the emailed code the close is refused', r.status === 403, r);
  r = await X.A.post('/api/auth/close-account/code');
  check('a code is mailed to the owner (address masked in the answer)', r.status === 200 && /\*\*\*@/.test(r.data.email), r);
  const code = t.mailer.lastCode(X.email);
  check('the code reached the owner mailbox', /^\d{6}$/.test(String(code)), code);
  r = await X.A.post('/api/auth/close-account', { password: PASSWORD, pin: X.pin, code: '000000' });
  check('a wrong emailed code refuses the close', r.status === 403, r);
  r = await X.A.get('/api/tables');
  check('still open after the wrong code', r.status === 200, r);

  r = await X.A.post('/api/auth/close-account', { password: PASSWORD, pin: X.pin, code });
  check('owner password + admin PIN + emailed code close the account', r.status === 200 && r.data.success && r.data.closed_at, r);
  r = await X.A.get('/api/tables');
  check('devices are blocked like a suspension, with the closed text', r.status === 403 && r.data.code === 'restaurant_suspended' && /closed/.test(r.data.error), r);
  const again = new Client(base);
  r = await again.post('/api/auth/owner/login', { email: X.email, password: PASSWORD });
  check('the owner cannot log in to a closed account', r.status === 403, r);

  r = await R.get(`/api/root/restaurants/${X.id}`);
  check('root sees it as closed, data kept', r.status === 200 && r.data.status === 'closed' && r.data.counts.tables >= 1, r.data);
  r = await R.get('/api/root/audit?q=account.close');
  check('closing is in the audit log', r.data.some(a => a.action === 'app.account.close' && a.target === X.id), r.data);

  r = await R.post(`/api/root/restaurants/${X.id}/activate`);
  check('root reopens it', r.status === 200, r);
  r = await again.post('/api/auth/owner/login', { email: X.email, password: PASSWORD });
  check('the owner can log in again', r.status === 200 && r.data.linked, r);
};
