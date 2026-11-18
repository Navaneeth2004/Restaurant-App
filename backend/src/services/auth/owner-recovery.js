'use strict';
/** Forgot password: a code is mailed to the owner's verified email, and with it they choose a new password. */
const { fail } = require('../../lib/http');
const { normalizeEmail } = require('../../lib/email');
const owners = require('../../repositories/central/owners.repo');
const providers = require('./providers');
const otp = require('./otp');
const mailer = require('../mail/mailer');

/** Says nothing about whether the address has an account. */
async function forgot(body = {}) {
  mailer.assertReady();
  const email = normalizeEmail(body.email);
  const owner = email ? owners.activeOwnerByEmail(email) : null;
  if (!owner || !owner.email_verified_at) return;
  try { await otp.sendCode(email, 'reset', 'Use this code to choose a new password.'); }
  catch (e) { if (e.status !== 429) throw e; }
}

async function reset(body = {}) {
  const email = normalizeEmail(body.email);
  const owner = email ? owners.activeOwnerByEmail(email) : null;
  const provider = providers.get('password');
  const problem = provider.validateNew(body.password);
  if (problem) fail(400, problem);                       // checked first, so a weak password does not use up the code
  if (!owner || !otp.check(email, 'reset', body.code)) fail(400, 'That code is not right or has expired.');
  owners.setPassword(owner.id, await provider.hash(body.password), new Date().toISOString());
}

module.exports = { forgot, reset };
