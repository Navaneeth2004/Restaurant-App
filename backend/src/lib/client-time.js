'use strict';
const WEEK_MS = 7 * 86_400_000;
const SKEW_MS = 5 * 60_000;

/** A time a phone reports for something it did earlier (while offline). @returns an ISO string, or null when it is missing, in the future or older than a week */
function clientTime(value, now = Date.now()) {
  if (typeof value !== 'string') return null;
  const t = Date.parse(value);
  if (!Number.isFinite(t) || t > now + SKEW_MS || t < now - WEEK_MS) return null;
  return new Date(t).toISOString();
}

module.exports = { clientTime };
