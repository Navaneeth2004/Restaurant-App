'use strict';
/** The owner closes their restaurant: devices are blocked like a suspension, the data stays until root purges it. Root can reopen it. */
const { fail } = require('../../lib/http');
const { failTracker } = require('../../lib/fail-tracker');
const owners = require('../../repositories/central/owners.repo');
const restaurants = require('../../repositories/central/restaurants.repo');
const providers = require('../auth/providers');
const pinGuard = require('../staff/pin-guard');
const bus = require('../../realtime/bus');

const fails = failTracker({ max: 5, windowMs: 15 * 60 * 1000, lockMs: 15 * 60 * 1000 });

/** Needs the OWNER's password and an admin PIN. @returns { closed_at } */
async function closeAccount({ restaurantId, deviceId, password, pin }) {
  const key = `close|${restaurantId}`;
  const wait = fails.check(key);
  if (wait) fail(429, `Too many wrong attempts. Try again in ${Math.max(1, Math.ceil(wait / 60000))} minute(s).`, { code: 'locked', retry_after: Math.ceil(wait / 1000) });

  const restaurant = restaurants.byId(restaurantId);
  const owner = restaurant ? owners.byId(restaurant.owner_id) : null;
  const passwordOk = await providers.get('password').verify(owner, { password });
  const admin = passwordOk ? await pinGuard.adminByPin(`dev:${deviceId}`, pin) : null;
  if (!passwordOk || !admin) {
    fails.fail(key);
    fail(403, 'The owner password or the admin PIN is not correct.');
  }
  fails.reset(key);

  const closedAt = new Date().toISOString();
  restaurants.close(restaurantId, closedAt);
  bus.kickRestaurant(restaurantId);
  return { closed_at: closedAt };
}

module.exports = { closeAccount };
