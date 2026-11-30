'use strict';
/** Suite: a root session belongs to one tab and one login at a time; the audit log reports its total for page numbers */
const { Client } = require('../client');

module.exports = async (t) => {
  const { base, check } = t;
  let r;

  console.log('\n[root: one session, audit pages]');
  const first = new Client(base);
  await t.rootLogin(first);
  r = await first.get('/api/root/overview');
  check('the logged-in tab works', r.status === 200, r);

  const otherTab = new Client(base);
  otherTab.jar = { ...first.jar };                       // same browser cookie, a different tab (no tab id)
  r = await otherTab.get('/api/root/overview');
  check('the cookie alone is not enough: a new tab must log in', r.status === 401, r);
  r = await otherTab.get('/api/root/me');
  check('a new tab is told nobody is signed in', r.status === 200 && r.data.email === null, r);

  const second = new Client(base);
  await t.rootLogin(second);
  r = await first.get('/api/root/overview');
  check('a newer login ends the older session', r.status === 401, r);
  r = await second.get('/api/root/overview');
  check('and the newer one works', r.status === 200, r);

  const noTab = new Client(base);
  r = await noTab.post('/api/root/login/verify', { email: t.ROOT.email, code: '123456' });
  check('verifying without a tab id is refused before any code is used', r.status === 400, r);

  r = await second.get('/api/root/audit/count');
  check('audit count answers a whole number', r.status === 200 && Number.isInteger(r.data.total) && r.data.total > 0, r);
  const total = r.data.total;
  r = await second.get('/api/root/audit?limit=500');
  check('the count matches the list', total > 500 || r.data.length === total, { total, listed: r.data.length });
  r = await second.get('/api/root/audit/count?q=root.login');
  const logins = r.data.total;
  r = await second.get('/api/root/audit?q=root.login&limit=500');
  check('the count follows the search filter', logins >= 1 && r.data.length === logins, { logins, listed: r.data.length });
  r = await second.get('/api/root/audit/count?source=app');
  const app = r.data.total;
  r = await second.get('/api/root/audit/count?source=root');
  check('app + root add up to everything', app + r.data.total === total, { app, root: r.data.total, total });
  r = await noTab.get('/api/root/audit/count');
  check('the count needs the login too', r.status === 401, r);
};
