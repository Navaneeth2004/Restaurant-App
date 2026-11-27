'use strict';
/**
 * Root console: its own cookie, no device / PIN involved. The two login steps (password, then emailed code) are open.
 * /root/me is open too, but answers "nobody" (email: null) instead of a 401, so a signed-out console start is silent.
 */
const { ROOT_COOKIE } = require('../../lib/cookies');
const rootSessions = require('../../services/root/sessions');

const OPEN = new Set(['/root/login', '/root/login/verify']);

module.exports = (req, res, next) => {
  req._smallBody = true;
  if (OPEN.has(req.path)) return next();
  const session = rootSessions.find(req.cookies[ROOT_COOKIE]);
  if (!session && req.path !== '/root/me') return res.status(401).json({ error: 'Please log in.', code: 'root_required' });
  req.root = session;
  return next();
};
