'use strict';
/** Creates a restaurant: its own database file plus the central rows. Rolls the file back if the central insert fails. */
const tenants = require('../../db/tenant/manager');
const restaurants = require('../../repositories/central/restaurants.repo');
const { newRestaurantId } = require('../../lib/ids');
const auto = require('../notifications/auto');

/**
 * @param newOwner  { id, phone, email, passwordHash, verified } to create the owner in the same transaction, OR
 * @param ownerId   an existing owner's id
 * @param status    'pending' while the owner still has to verify the email, otherwise 'active'
 * @returns { id }
 */
function createRestaurant({ newOwner, ownerId, name, adminName, adminPinHash, plan = 'trial', trialDays = 30, notes = null, status = 'active' }) {
  const id = newRestaurantId();
  const trialEndsAt = plan === 'trial' ? new Date(Date.now() + trialDays * 86400000).toISOString() : null;
  let dbFile = null;
  try {
    dbFile = tenants.create({ id, restaurantName: name, adminName, adminPinHash });
    restaurants.createWithOwner({
      owner: newOwner || null,
      restaurant: { id, ownerId: newOwner ? newOwner.id : ownerId, name, dbFile, plan, notes, status, trialEndsAt, now: new Date().toISOString() },
    });
  } catch (e) {
    if (dbFile) tenants.remove(dbFile);
    throw e;
  }
  auto.welcome({ id, name, plan, trial_ends_at: trialEndsAt });
  return { id };
}

module.exports = { createRestaurant };
