'use strict';
/** After a plan ended (and ENFORCE_TRIAL is on) a restaurant is read-only: everything may be read, only these writes still work. */
const MESSAGE = 'Your plan has ended, so this restaurant is read-only. Please contact support to extend it.';

const READS = new Set(['GET', 'HEAD', 'OPTIONS']);
const WRITES_ALLOWED = [
  /^\/staff\/(verify|logout|check-pin|session\/validate)\/?$/,   // PIN login, logout, heartbeat, admin PIN check
  /^\/auth\/device\/unlink\/?$/,
  /^\/auth\/close-account(\/code)?\/?$/,
  /^\/helper\/jobs\/\d+\/(claim|printed|failed)\/?$/,       // the print helper still prints what was already ordered
  /^\/bug-report\/?$/,                                           // "Request extension" is a ticket
  /^\/notifications\/(read|\d+\/vote)\/?$/,
];


/**
 * Work a phone saved while offline BEFORE the lock may still be sent after it: a sale already made must not be lost. Only the four things the offline queue
 * sends are allowed, and only when the phone says (X-Queued-At) it saved them before `lockedAt`. The phone's clock alone is not trusted: the server also
 * insists the time is not in the future and that the send happens within SYNC_DAYS of the lock (the same 7 days the server remembers request ids).
 * A refused entry stays on the phone as "needs attention"; it is never deleted.
 */
const SYNC_DAYS = 7;
const DAY_MS = 86400_000;
const QUEUED_WRITES = [
  ['POST', /^\/orders\/?$/], ['PATCH', /^\/orders\/[^/]+\/deliver\/?$/],
  ['POST', /^\/orders\/[^/]+\/bill-printed\/?$/], ['PATCH', /^\/orders\/[^/]+\/close\/?$/],
];
function allowsQueued(method, path, queuedAt, lockedAt, now = Date.now()) {
  if (!QUEUED_WRITES.some(([m, re]) => m === method && re.test(path))) return false;
  const at = Number(queuedAt);
  const lock = Date.parse(lockedAt);
  if (!Number.isFinite(at) || Number.isNaN(lock)) return false;
  return at < lock && at <= now && now <= lock + SYNC_DAYS * DAY_MS;
}

/** @param path the path under /api */
const allows = (method, path) => READS.has(method) || WRITES_ALLOWED.some(re => re.test(path));

module.exports = { MESSAGE, allows, allowsQueued, SYNC_DAYS };
