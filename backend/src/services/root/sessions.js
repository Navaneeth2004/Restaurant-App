'use strict';
/**
 * Root console sessions ("root" = the platform operator). Root accounts are rows in `owners` with role = 'root'
 * and can only be created from the server command line, never through the website.
 * A session needs BOTH the httpOnly cookie AND the id of the browser tab that logged in (header X-Root-Tab, kept in
 * that tab's sessionStorage). So a new tab always asks for the login, and a new login ends every older session.
 */
const cfg = require('../../config/env');
const { fail } = require('../../lib/http');
const { randomToken, sha256, safeEqual } = require('../../lib/crypto');
const sessions = require('../../repositories/central/root-sessions.repo');

const HOUR = 3600000;
const TAB_RE = /^[a-f0-9]{16,64}$/i;

const tabHash = (tab) => (TAB_RE.test(String(tab || '')) ? sha256(`root-tab|${tab}`) : null);

/** The hash of a valid tab id, or a 400 (checked BEFORE a login code is used up). */
function requireTab(tab) {
  const hash = tabHash(tab);
  if (!hash) fail(400, 'Reload the root console and try again.');
  return hash;
}

/** @returns { token } — the route puts it in a session cookie (gone when the browser closes) */
function create(owner, meta, tab) {
  const binder = requireTab(tab);
  const token = randomToken(32);
  const now = new Date().toISOString();
  sessions.purgeExpired(now);
  sessions.removeForOwner(owner.id);
  sessions.insert({
    id: sha256(token), ownerId: owner.id, now, ip: meta.ip, userAgent: meta.userAgent, tabHash: binder,
    expiresAt: new Date(Date.now() + cfg.ROOT_SESSION_HOURS * HOUR).toISOString(),
  });
  return { token };
}

/**
 * { sessionId, owner: {id, phone, email} } for a valid, non-idle session of THIS tab, else null.
 * @param options.touch    false = the background check does not count as activity
 * @param options.needTab  false only for the ticket screenshot <img>, which cannot send a header
 */
function find(cookieValue, tab, { touch = true, needTab = true } = {}) {
  if (!cookieValue) return null;
  const id = sha256(cookieValue);
  const row = sessions.find(id);
  if (!row) return null;
  if (needTab) {
    const mine = tabHash(tab);
    if (!mine || !row.tab_hash || !safeEqual(mine, row.tab_hash)) return null;
  }
  const now = Date.now();
  if (new Date(row.expires_at).getTime() < now) return null;
  if (now - new Date(row.last_seen_at).getTime() > cfg.ROOT_IDLE_HOURS * HOUR) return null;
  if (touch) sessions.touch(id, new Date(now).toISOString());
  return { sessionId: id, owner: { id: row.owner_id, phone: row.phone, email: row.email } };
}

function destroy(cookieValue) {
  if (cookieValue) sessions.remove(sha256(cookieValue));
}

module.exports = { create, find, destroy, requireTab };
