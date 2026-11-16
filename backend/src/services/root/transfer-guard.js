'use strict';
/** Export and import hand out (or take in) every restaurant's data, so each one re-checks the root password, with a lockout. */
const { fail } = require('../../lib/http');
const { failTracker } = require('../../lib/fail-tracker');
const rootAuth = require('./auth');

const fails = failTracker({ max: 5, windowMs: 15 * 60 * 1000, lockMs: 15 * 60 * 1000 });

async function assertRootPassword(ownerId, password) {
  const key = `transfer|${ownerId}`;
  const wait = fails.check(key);
  if (wait) fail(429, `Too many wrong passwords. Try again in ${Math.ceil(wait / 60000)} minute(s).`);
  if (!password || !(await rootAuth.confirmPassword(ownerId, String(password)))) {
    fails.fail(key);
    fail(403, 'Your root password is incorrect.');
  }
  fails.reset(key);
}

module.exports = { assertRootPassword };
