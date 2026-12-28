'use strict';
/**
 * Bill details: what a restaurant prints on its bills through the bill style's payment QR, review QR, social, offer and business
 * blocks. These are plain values entered by the admin; the root's style only decides where and how they look.
 */
const { fail } = require('../../lib/http');

const UPI_ID = /^[a-z0-9._-]{2,64}@[a-z0-9]{2,32}$/i;
const FSSAI = /^\d{14}$/;
const CONTROL = /[\u0000-\u001f\u007f]/;
const MAX_HANDLES = 4;
const HANDLE_MAX = 40;

const line = (value, max, label) => {
  const text = value.trim();
  if (text.length > max || CONTROL.test(text)) fail(400, `${label} must be at most ${max} characters, on one line.`);
  return text;
};

function upiId(value) {
  const id = value.trim();
  if (id && !UPI_ID.test(id)) fail(400, 'That UPI ID is not valid (it looks like name@bank).');
  return id;
}

/** Only a full https link: the bill prints it as a QR code that customers scan. */
function reviewUrl(value) {
  const text = value.trim();
  if (text === '') return '';
  let url;
  try { url = new URL(text); } catch (_) { return fail(400, 'The review link must be a full https:// link.'); }
  if (url.protocol !== 'https:' || text.length > 300 || /\s/.test(text)) fail(400, 'The review link must be a full https:// link.');
  return text;
}

function handles(value) {
  const lines = value.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length > MAX_HANDLES) fail(400, `Give at most ${MAX_HANDLES} social handles, one per line.`);
  return lines.map(l => line(l, HANDLE_MAX, 'A social handle')).join('\n');
}

function offerDays(value) {
  const text = value.trim();
  if (text === '') return '';
  const n = Number(text);
  if (!Number.isInteger(n) || n < 1 || n > 365) fail(400, 'Offer validity must be a whole number of days from 1 to 365.');
  return String(n);
}

const RULES = {
  upi_id: upiId,
  upi_name: (v) => line(v, 40, 'The payee name'),
  review_url: reviewUrl,
  social_handles: handles,
  offer_text: (v) => line(v, 120, 'The offer'),
  offer_days: offerDays,
  fssai: (v) => { const n = v.trim(); if (n && !FSSAI.test(n)) fail(400, 'The FSSAI number is 14 digits.'); return n; },
};

/** Checks (and tidies) the bill-details keys of a settings update, in place. Throws 400 for a bad value. */
function clean(accepted) {
  for (const [key, rule] of Object.entries(RULES)) if (key in accepted) accepted[key] = rule(accepted[key]);
}

module.exports = { clean };
