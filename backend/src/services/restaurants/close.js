'use strict';
/** The owner closes their restaurant: devices are blocked like a suspension, the data stays until root purges it. Root can reopen it. */
const { fail } = require('../../lib/http');
const { failTracker } = require('../../lib/fail-tracker');
const owners = require('../../repositories/central/owners.repo');
const restaurants = require('../../repositories/central/restaurants.repo');
const providers = require('../auth/providers');
const otp = require('../auth/otp');
const mailer = require('../mail/mailer');
const pinGuard = require('../staff/pin-guard');
const bus = require('../../realtime/bus');

const fails = failTracker({ max: 5, windowMs: 15 * 60 * 1000, lockMs: 15 * 60 * 1000 });
const PURPOSE = 'close_account';
const mask = (email) => email.replace(/^(.).*(@.*)$/, '$1***$2');

function ownerOf(restaurantId) {
  const restaurant = restaurants.byId(restaurantId);
  return restaurant ? owners.byId(restaurant.owner_id) : null;
}

/** Mails a 6-digit code to the OWNER's email (an admin on a stolen device cannot read it). @returns { email } masked */
async function sendCloseCode(restaurantId) {
  mailer.assertReady();
  const owner = ownerOf(restaurantId);
  if (!owner || !owner.email) fail(400, 'This account has no email address, so a code cannot be sent. Please contact support.');
  await otp.sendCode(owner.email, PURPOSE, 'Use this code to confirm closing your restaurant account.');
  return { email: mask(owner.email) };
}

/** Needs the OWNER's password, an admin PIN and the code from the owner's email. @returns { closed_at } */
async function closeAccount({ restaurantId, deviceId, password, pin, code }) {
  const key = `close|${restaurantId}`;
  const wait = fails.check(key);
  if (wait) fail(429, `Too many wrong attempts. Try again in ${Math.max(1, Math.ceil(wait / 60000))} minute(s).`, { code: 'locked', retry_after: Math.ceil(wait / 1000) });

  const owner = ownerOf(restaurantId);
  const passwordOk = await providers.get('password').verify(owner, { password });
  const admin = passwordOk ? await pinGuard.adminByPin(`dev:${deviceId}`, pin) : null;
  const codeOk = admin && owner && owner.email ? otp.check(owner.email, PURPOSE, code) : false;
  if (!passwordOk || !admin || !codeOk) {
    fails.fail(key);
    fail(403, 'The owner password, the admin PIN or the email code is not correct.');
  }
  fails.reset(key);

  const closedAt = new Date().toISOString();
  restaurants.close(restaurantId, closedAt);
  bus.kickRestaurant(restaurantId);
  return { closed_at: closedAt };
}

module.exports = { closeAccount, sendCloseCode };
