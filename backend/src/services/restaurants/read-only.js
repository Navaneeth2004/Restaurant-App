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

/** @param path the path under /api */
const allows = (method, path) => READS.has(method) || WRITES_ALLOWED.some(re => re.test(path));

module.exports = { MESSAGE, allows };
