'use strict';
/**
 * Durable "already done" memory for order requests. A phone that was offline may retry an order hours later, or after
 * the server restarted: the stored answer is returned and the order is NOT applied a second time.
 */
const log = require('../../repositories/orders/request-log.repo');

const KEEP_DAYS = 7;
const validId = (id) => typeof id === 'string' && id.length >= 8 && id.length <= 64;
let lastPurge = 0;

function get(id) {
  if (!validId(id)) return null;
  const raw = log.get(id);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

/** Call inside the same transaction that applies the order, so "applied" and "remembered" cannot drift apart. */
function set(id, value) {
  if (!validId(id)) return;
  const now = Date.now();
  log.put(id, JSON.stringify(value), new Date(now).toISOString());
  if (now - lastPurge > 3600_000) { lastPurge = now; log.purgeBefore(new Date(now - KEEP_DAYS * 86400_000).toISOString()); }
}

module.exports = { get, set, KEEP_DAYS };
