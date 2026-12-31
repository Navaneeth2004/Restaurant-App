'use strict';
/** All environment-driven settings. The ONLY place that reads process.env. */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const bool = (v, d) => (v === undefined || v === '' ? d : String(v).toLowerCase() === 'true');
const days = (v, d) => (v === undefined || v === '' ? d : Math.max(0, parseInt(v, 10) || 0));
const IS_PROD = process.env.NODE_ENV === 'production';
const IS_TEST = process.env.NODE_ENV === 'test';
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', '..', 'data');
const tp = process.env.TRUST_PROXY;

module.exports = {
  IS_PROD,
  IS_TEST,
  PORT: process.env.PORT || 4000,
  DEPLOYMENT: process.env.DEPLOYMENT || 'cloud',

  DATA_DIR,
  CENTRAL_DB: path.join(DATA_DIR, 'accounts.db'),
  TENANT_DIR: path.join(DATA_DIR, 'tenants'),
  FILES_DIR: path.join(DATA_DIR, 'files'),
  TICKETS_DIR: path.join(DATA_DIR, 'tickets'),
  // where the print helper installer (.exe) is put on the server
  HELPER_DIR: process.env.HELPER_DIR ? path.resolve(process.env.HELPER_DIR) : path.join(DATA_DIR, 'helper'),

  COOKIE_SECURE: bool(process.env.COOKIE_SECURE, IS_PROD),
  ALLOW_INSECURE_COOKIES: bool(process.env.ALLOW_INSECURE_COOKIES, false),
  TRUST_PROXY: tp ? (Number.isNaN(Number(tp)) ? tp : Number(tp)) : 0,
  PUBLIC_URL: (process.env.PUBLIC_URL || '').replace(/\/$/, ''),
  CORS_ORIGINS: (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean),

  ALLOW_REGISTRATION: bool(process.env.ALLOW_REGISTRATION, true),
  AUTH_METHODS: (process.env.AUTH_METHODS || 'password').split(',').map(s => s.trim()).filter(Boolean),
  DEFAULT_COUNTRY_CODE: process.env.DEFAULT_COUNTRY_CODE || '91',
  MAX_OPEN_TENANTS: parseInt(process.env.MAX_OPEN_TENANTS || '100', 10),
  ENFORCE_TRIAL: bool(process.env.ENFORCE_TRIAL, false),
  // Days after "Plan ends" before a restaurant turns read-only (only when ENFORCE_TRIAL=true). 0 = right away.
  PLAN_GRACE_DAYS: days(process.env.PLAN_GRACE_DAYS, 15),
  // Read-only never starts in the middle of service: it waits for the first moment after the grace days when the server clock says this hour
  // (default 4 am, like BACKUP_HOUR). -1 = the exact moment. Only used when there are grace days.
  PLAN_LOCK_HOUR: IS_TEST ? -1 : Math.min(23, days(process.env.PLAN_LOCK_HOUR, 4)),
  // Shown on the "Your plan ended" screen (an email address, phone number or link).
  SUPPORT_CONTACT: process.env.SUPPORT_CONTACT || '',

  // Log clean-up, in days (0 = keep for ever): the root audit log, and resolved/closed support tickets with their screenshots.
  AUDIT_RETENTION_DAYS: days(process.env.AUDIT_RETENTION_DAYS, 90),
  TICKET_RETENTION_DAYS: days(process.env.TICKET_RETENTION_DAYS, 180),

  // Automatic nightly copy of accounts.db + every restaurant database, kept on this server (photos are not included: copy DATA_DIR/files).
  BACKUP_AUTO: !IS_TEST && process.env.BACKUP_AUTO !== 'false',
  BACKUP_DIR: process.env.BACKUP_DIR ? path.resolve(process.env.BACKUP_DIR) : path.join(DATA_DIR, '..', 'pos-backups'),
  BACKUP_KEEP: days(process.env.BACKUP_KEEP, 14),
  // A second place for every nightly copy and the photos: a USB drive or a synced cloud folder. Empty = none.
  BACKUP_COPY_DIR: process.env.BACKUP_COPY_DIR ? path.resolve(process.env.BACKUP_COPY_DIR) : '',
  BACKUP_HOUR: Math.min(23, days(process.env.BACKUP_HOUR, 3)),   // server clock: the copy is taken once after this hour
  // Largest backup zip a restaurant can restore (the unpacked size may be three times that).
  MAX_RESTORE_MB: days(process.env.MAX_RESTORE_MB, 200) || 200,

  // Email (sign-up codes, password reset, root login). Without SMTP_HOST the codes are only printed to the console (development).
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  MAIL_FROM: process.env.MAIL_FROM || '',
  OTP_MINUTES: 10,
  OTP_RESEND_MS: IS_TEST ? 0 : 60 * 1000,
  // sign-in / pairing attempts per IP per 15 minutes (the test run signs in far more often than a person does)
  IP_ATTEMPTS_MAX: IS_TEST ? 400 : 40,

  ROOT_SESSION_HOURS: 8,
  ROOT_IDLE_HOURS: 2,
  DEVICE_COOKIE_DAYS: 365,
  STAFF_COOKIE_DAYS: 7,
  STAFF_SESSION_DAYS: 7,       // enforced on the server, not just by the cookie
  STAFF_ACTIVE_HOURS: 4,       // a session with no real user action for this long no longer blocks a login elsewhere
  PAIRING_CODE_MINUTES: 10,
};
