'use strict';
/** Settings of the automatic start of day for portion counts: on/off and the local time (HH:MM). */
const { fail } = require('../../lib/http');

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const RULES = {
  counts_auto_reset: (v) => (v === 'true' || v === 'false' ? v : fail(400, 'The automatic start of day must be on or off.')),
  counts_reset_time: (v) => (TIME.test(v.trim()) ? v.trim() : fail(400, 'Choose a time of day like 06:00.')),
};

function clean(accepted) {
  for (const [key, rule] of Object.entries(RULES)) if (key in accepted) accepted[key] = rule(accepted[key]);
}

module.exports = { clean };
