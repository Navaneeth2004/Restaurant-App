'use strict';
/** Root login: email + password, then a code mailed to that email. */
const { fail } = require('../../lib/http');
const { normalizeEmail } = require('../../lib/email');
const { failTracker } = require('../../lib/fail-tracker');
const owners = require('../../repositories/central/owners.repo');
const providers = require('../auth/providers');
const otp = require('../auth/otp');
const mailer = require('../mail/mailer');
const audit = require('./audit');

const loginFails = failTracker({ max: 5, windowMs: 15 * 60 * 1000, lockMs: 30 * 60 * 1000 });
const codeFails = failTracker({ max: 8, windowMs: 15 * 60 * 1000, lockMs: 30 * 60 * 1000 });
const tooMany = (ms) => fail(429, `Too many attempts. Try again in ${Math.ceil(ms / 60000)} minute(s).`);

/** Step 1. @returns the root owner row when the password is right (the caller then mails the code) */
async function login(body = {}, ip) {
  mailer.assertReady();
  const email = normalizeEmail(body.email);
  const key = `root|${ip}`;
  const wait = loginFails.check(key);
  if (wait) tooMany(wait);

  const owner = email ? owners.activeRootByEmail(email) : null;
  if (!(await providers.get('password').verify(owner, body))) {
    loginFails.fail(key);
    audit.record({ ip }, 'root.login_failed', email || 'invalid');
    fail(401, 'Incorrect email or password.');
  }
  loginFails.reset(key);
  return owner;
}

const sendCode = (owner) => otp.sendCode(owner.email, 'root_login', 'Use this code to finish signing in to the root console.');

/** Step 2. @returns the root owner row when the emailed code is right */
async function verifyCode(body = {}, ip) {
  const key = `rootcode|${ip}`;
  const wait = codeFails.check(key);
  if (wait) tooMany(wait);
  const email = normalizeEmail(body.email);
  const owner = email ? owners.activeRootByEmail(email) : null;
  if (!owner || !otp.check(email, 'root_login', body.code)) {
    codeFails.fail(key);
    audit.record({ ip }, 'root.login_failed', email || 'invalid');
    fail(401, 'That code is not right or has expired.');
  }
  codeFails.reset(key);
  return owner;
}

/** Re-checks the logged-in root user's password before a dangerous action. */
async function confirmPassword(ownerId, password) {
  const me = owners.byId(ownerId);
  return providers.get('password').verify(me, { password });
}

module.exports = { login, sendCode, verifyCode, confirmPassword };
