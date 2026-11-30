'use strict';
/** Sends email through SMTP. Without SMTP settings, development and tests keep the message in `outbox` (and print it); production refuses. */
const nodemailer = require('nodemailer');
const cfg = require('../../config/env');
const { HttpError } = require('../../lib/http');

const outbox = [];
let transport = null;
const configured = () => !!(cfg.SMTP_HOST && cfg.MAIL_FROM);

/** Throws 503 before anything is created when production has no mail setup. */
function assertReady() {
  if (!configured() && cfg.IS_PROD) throw new HttpError(503, 'Email is not set up on this server yet. Please contact support.');
}

async function send({ to, subject, text, code }) {
  assertReady();
  if (!configured()) {
    outbox.push({ to, subject, text, code });
    if (outbox.length > 50) outbox.shift();
    if (!cfg.IS_TEST) console.log(`[Mail] To ${to} — ${subject}\n${text}\n`);
    return;
  }
  // Short timeouts: an unreachable mail server must give a clear error, never a request that hangs for minutes.
  transport = transport || nodemailer.createTransport({
    host: cfg.SMTP_HOST, port: cfg.SMTP_PORT, secure: cfg.SMTP_PORT === 465,
    auth: cfg.SMTP_USER ? { user: cfg.SMTP_USER, pass: cfg.SMTP_PASS } : undefined,
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  try { await transport.sendMail({ from: cfg.MAIL_FROM, to, subject, text }); }
  catch (e) { console.error('[Mail] send failed:', e.message); throw new HttpError(502, 'We could not send the email. Please check the address and try again in a moment.'); }
}

/** The newest code mailed to an address (tests only: it is only kept while SMTP is not configured). */
const lastCode = (to) => { const m = [...outbox].reverse().find(x => x.to === to); return m ? m.code : null; };

module.exports = { send, assertReady, lastCode, outbox };
