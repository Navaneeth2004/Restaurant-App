'use strict';
/**
 * Dangerous root actions (suspend, reopen, revoke devices, reset an owner password, change plan/limits/features) need the
 * root password typed again. Typing it opens a short window in THAT root session; it is kept in memory, so a restart closes it.
 */
const { fail } = require('../../lib/http');

const WINDOW_MS = 5 * 60 * 1000;
const until = new Map();     // root session id -> end of the window

/** @returns the length of the window in minutes */
function grant(sessionId) {
  const now = Date.now();
  for (const [id, end] of until) if (end <= now) until.delete(id);
  until.set(sessionId, now + WINDOW_MS);
  return WINDOW_MS / 60000;
}

/** Throws 403 `root_password_required` unless this request's root session confirmed its password recently. */
function need(req) {
  const end = req.root && until.get(req.root.sessionId);
  if (!end || end <= Date.now()) fail(403, 'Enter your root password to continue.', { code: 'root_password_required' });
}

module.exports = { grant, need };
