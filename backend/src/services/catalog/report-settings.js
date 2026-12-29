'use strict';
/** Settings of the daily closing report email: on/off, the local time to send it, and an optional address (empty = the owner's own). */
const { fail } = require('../../lib/http');
const { normalizeEmail } = require('../../lib/email');

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const RULES = {
  report_email_enabled: (v) => (v === 'true' || v === 'false' ? v : fail(400, 'The daily report switch must be on or off.')),
  report_email_time: (v) => (TIME.test(v.trim()) ? v.trim() : fail(400, 'Choose a time of day like 23:00.')),
  report_email_to: (v) => {
    const text = v.trim();
    if (text === '') return '';
    return normalizeEmail(text) || fail(400, 'That email address is not valid.');
  },
};

/** Checks (and tidies) the report keys of a settings update, in place. Throws 400 for a bad value. */
function clean(accepted) {
  for (const [key, rule] of Object.entries(RULES)) if (key in accepted) accepted[key] = rule(accepted[key]);
}

module.exports = { clean };
