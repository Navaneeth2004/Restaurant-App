'use strict';
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Lowercase, trimmed address, or null when it does not look like one. */
function normalizeEmail(value) {
  const e = String(value === undefined || value === null ? '' : value).trim().toLowerCase();
  return e.length <= 120 && EMAIL_RE.test(e) ? e : null;
}

module.exports = { normalizeEmail };
