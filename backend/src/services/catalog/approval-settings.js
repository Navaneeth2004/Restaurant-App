'use strict';
/**
 * What a supervisor may approve and how strict cancelling is (owner-only settings):
 *   supervisor_discount_cap   the most a supervisor may give as a discount, in percent of the items (default 20; above it only an admin)
 *   supervisor_comp           'true' (default) = a supervisor may make a bill complimentary; 'false' = only an admin
 *   cancel_grace_seconds      how long after an order was placed a waiter may still cancel it without approval (default 120; 0 = every cancel needs approval)
 *   require_open_shift         'true' = a bill cannot be closed while no cash shift is open (default 'false': the app only reminds)
 */
const { fail } = require('../../lib/http');
const settings = require('../../repositories/catalog/settings.repo');

const DEFAULTS = { discountCap: 20, graceSeconds: 120 };

const whole = (raw, min, max, fallback) => {
  const n = Number(raw);
  return raw !== undefined && raw !== null && raw !== '' && Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};

function clean(accepted) {
  if ('supervisor_discount_cap' in accepted && whole(accepted.supervisor_discount_cap, 0, 100, null) === null) fail(400, 'The most a supervisor may discount is a whole percent from 0 to 100.');
  if ('cancel_grace_seconds' in accepted && whole(accepted.cancel_grace_seconds, 0, 3600, null) === null) fail(400, 'The time a waiter may cancel freely is a whole number of seconds from 0 to 3600.');
  if ('require_open_shift' in accepted) accepted.require_open_shift = accepted.require_open_shift === 'true' ? 'true' : 'false';
  if ('supervisor_comp' in accepted) accepted.supervisor_comp = accepted.supervisor_comp === 'false' ? 'false' : 'true';
}

/** @returns { discountCap, complimentary, graceSeconds, requireShift } */
function read() {
  return {
    discountCap: whole(settings.get('supervisor_discount_cap'), 0, 100, DEFAULTS.discountCap),
    complimentary: settings.get('supervisor_comp') !== 'false',
    graceSeconds: whole(settings.get('cancel_grace_seconds'), 0, 3600, DEFAULTS.graceSeconds),
    requireShift: settings.get('require_open_shift') === 'true',
  };
}

module.exports = { clean, read };
