'use strict';
/** Setting of the business day: when it starts, as minutes after midnight (0 = midnight, 240 = 04:00). */
const { fail } = require('../../lib/http');
const { MAX_DAY_START } = require('../../lib/local-time');

function clean(accepted) {
  if (!('day_start_min' in accepted)) return;
  const n = Number(accepted.day_start_min);
  if (!Number.isInteger(n) || n < 0 || n > MAX_DAY_START) fail(400, 'Choose a start of the business day between 00:00 and 12:00.');
  accepted.day_start_min = String(n);
}

module.exports = { clean };
