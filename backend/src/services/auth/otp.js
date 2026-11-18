'use strict';
/** One-time 6-digit codes sent by email (sign-up verification, password reset, root login). Stored hashed; one open code per address and purpose. */
const cfg = require('../../config/env');
const { fail } = require('../../lib/http');
const { sha256, randomDigits, safeEqual, uuid } = require('../../lib/crypto');
const codes = require('../../repositories/central/email-codes.repo');
const mailer = require('../mail/mailer');

const MAX_ATTEMPTS = 5;

async function issue(email, purpose) {
  const now = Date.now();
  const last = codes.lastCreated(email, purpose);
  const waitMs = last ? cfg.OTP_RESEND_MS - (now - Date.parse(last)) : 0;
  if (waitMs > 0) {
    const wait = Math.ceil(waitMs / 1000);
    fail(429, `Please wait ${wait} second${wait === 1 ? '' : 's'} before asking for another code.`, { code: 'otp_wait', retry_after: wait });
  }
  codes.purge(new Date(now).toISOString());
  codes.clearOpen(email, purpose);
  const code = randomDigits(6);
  codes.insert({ id: uuid(), email, purpose, hash: sha256(code), now: new Date(now).toISOString(), expiresAt: new Date(now + cfg.OTP_MINUTES * 60000).toISOString() });
  return code;
}

/** Creates a code and mails it. */
async function sendCode(email, purpose, intro) {
  const code = await issue(email, purpose);
  await mailer.send({
    to: email, subject: 'Your Restaurant POS code', code,
    text: `${intro}\n\nYour code: ${code}\n\nIt works for ${cfg.OTP_MINUTES} minutes. If you did not ask for it, you can ignore this email.`,
  });
}

/** true when the code is right (and now used up), false when wrong, missing or expired. Throws 429 after too many wrong tries. */
function check(email, purpose, code) {
  const row = codes.open(email, purpose);
  if (!row || Date.parse(row.expires_at) < Date.now()) return false;
  if (row.attempts >= MAX_ATTEMPTS) fail(429, 'Too many wrong codes. Please ask for a new one.');
  if (!safeEqual(sha256(String(code || '').replace(/\D/g, '')), row.code_hash)) { codes.bump(row.id); return false; }
  codes.consume(row.id, new Date().toISOString());
  return true;
}

module.exports = { sendCode, check };
