'use strict';
/** Suite: auth & devices (email sign-up with a verification code) */
module.exports = async (t) => {
  const { A, anon, check, S, OWNER, mailer } = t;
  const signup = { email: OWNER.email, phone: '98765 43210', password: OWNER.password, restaurant_name: 'Test Diner', admin_name: 'Boss', admin_pin: '4826' };
  const Q = new t.Client(t.base);          // a separate browser for the password-reset part
  let r;

  console.log('\n[auth & devices]');
  r = await A.post('/api/auth/owner/register', { ...signup, email: 'not-an-email' });
  check('a bad email is refused', r.status === 400, r);
  r = await A.post('/api/auth/owner/register', signup);
  check('register -> 201, nothing is linked until the emailed code is entered', r.status === 201 && r.data.needs_verification === true && !r.data.linked, r);
  r = await A.get('/api/auth/device/status');
  check('the device is not linked yet', r.data.linked === false, r.data);
  r = await A.post('/api/auth/owner/verify', { email: OWNER.email, code: '000000' });
  check('a wrong code is refused', r.status === 400, r);
  r = await anon.post('/api/auth/owner/login', { email: OWNER.email, password: 'wrong-pass' });
  check('wrong password -> 401', r.status === 401);
  r = await anon.post('/api/auth/owner/login', { email: OWNER.email, password: OWNER.password });
  check('login before verifying -> asks for the code instead of the app', r.status === 200 && r.data.needs_verification === true && !r.data.linked, r);
  r = await A.get('/api/tables');
  check('an unverified account cannot reach the app', r.status === 401);
  r = await A.post('/api/auth/owner/verify', { email: OWNER.email, code: mailer.lastCode(OWNER.email) });
  check('the emailed code verifies the account and links the device', r.status === 200 && r.data.linked, r);
  r = await A.get('/api/auth/device/status');
  check('device status linked', r.data.linked && r.data.restaurant.name === 'Test Diner', r.data);
  r = await A.post('/api/auth/owner/verify', { email: OWNER.email, code: mailer.lastCode(OWNER.email) });
  check('a used code cannot be used again', r.status === 400, r);
  r = await anon.post('/api/auth/owner/register', { ...signup, email: 'other@test.example' });
  check('duplicate phone (same number, other format) -> 409', r.status === 409, r);
  r = await anon.post('/api/auth/owner/register', { ...signup, phone: '9123456789', email: 'OWNER@test.example' });
  check('duplicate email (any capitals) -> 409', r.status === 409, r);
  r = await anon.get('/api/tables');
  check('unlinked device -> 401 device_required', r.status === 401 && r.data.code === 'device_required');
  r = await A.get('/api/tables');
  check('linked but no PIN -> 401 staff_required', r.status === 401 && r.data.code === 'staff_required');
  r = await A.post('/api/staff/verify', { pin: '0000' });
  check('wrong PIN -> 401', r.status === 401);
  r = await A.post('/api/staff/verify', { pin: '4826' });
  check('admin PIN login', r.status === 200 && r.data.role === 'admin', r);
  const adminSession = r.data; S.adminSession = adminSession;
  r = await A.post('/api/staff/session/validate', { staffId: adminSession.id, sessionToken: adminSession.sessionToken });
  check('heartbeat valid (POST, token not in the URL)', r.data.valid === true);

  // password reset by email code
  r = await Q.post('/api/auth/owner/forgot', { email: 'nobody@test.example' });
  check('forgot password says the same for an unknown address', r.status === 200, r);
  r = await Q.post('/api/auth/owner/forgot', { email: OWNER.email });
  const resetCode = mailer.lastCode(OWNER.email);
  r = await Q.post('/api/auth/owner/reset', { email: OWNER.email, code: resetCode, password: 'short' });
  check('a weak new password is refused and the code is not used up', r.status === 400, r);
  r = await Q.post('/api/auth/owner/reset', { email: OWNER.email, code: resetCode, password: 'newpassword456' });
  check('reset with the emailed code', r.status === 200, r);
  r = await Q.post('/api/auth/owner/login', { email: OWNER.email, password: 'newpassword456' });
  check('the new password works', r.status === 200 && r.data.linked, r);
  r = await Q.post('/api/auth/owner/forgot', { email: OWNER.email });
  r = await Q.post('/api/auth/owner/reset', { email: OWNER.email, code: mailer.lastCode(OWNER.email), password: OWNER.password });
  check('back to the original password for the other suites', r.status === 200, r);
};
