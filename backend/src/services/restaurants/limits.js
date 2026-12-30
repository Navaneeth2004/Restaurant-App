'use strict';
/** Plan limits and "may this restaurant use the system right now?" in ONE place. */
const cfg = require('../../config/env');
const { LIMIT_KEYS } = require('../../config/plans');
const { parseJson } = require('../../lib/json');
const restaurants = require('../../repositories/central/restaurants.repo');
const devices = require('../../repositories/central/devices.repo');
const catalog = require('../features/catalog');

const LIMIT_MSG = 'This restaurant has reached the number of devices its plan allows. Remove an old device first (Admin → Devices) or contact support.';
const DAY_MS = 86400000;

const parse = (json) => parseJson(json, {});

/** Effective limits (the subscription's limits + per-restaurant overrides). null/undefined = unlimited. */
function limitsFor(r) {
  const sub = catalog.load().subs.get(r.plan);
  return { ...(sub ? sub.limits : {}), ...parse(r.limits_json) };
}

/** { ok, limit } — ok is false once `current` has reached the limit. */
function check(r, key, current) {
  const lim = limitsFor(r)[key];
  if (lim === undefined || lim === null || lim === '') return { ok: true, limit: null };
  return { ok: current < Number(lim), limit: Number(lim) };
}

/** "Plan ends" (column trial_ends_at, any plan; empty = never) is over, counting the grace days. Only matters when ENFORCE_TRIAL is on. */
function planEnded(r) {
  if (!cfg.ENFORCE_TRIAL || !r.trial_ends_at) return false;
  const end = Date.parse(r.trial_ends_at);
  return !Number.isNaN(end) && end + cfg.PLAN_GRACE_DAYS * DAY_MS < Date.now();
}

/** { endedAt, readOnlyAt } while the end date has passed but the grace days still keep the restaurant fully working; otherwise null. */
function inGrace(r) {
  if (!cfg.ENFORCE_TRIAL || !r.trial_ends_at || cfg.PLAN_GRACE_DAYS <= 0) return null;
  const end = Date.parse(r.trial_ends_at);
  if (Number.isNaN(end) || end > Date.now() || planEnded(r)) return null;
  return { endedAt: r.trial_ends_at, readOnlyAt: new Date(end + cfg.PLAN_GRACE_DAYS * DAY_MS).toISOString() };
}

/**
 * { allowed: false, closed? } the restaurant cannot be used at all (suspended or closed);
 * { allowed: true, readOnly: true, endedAt } the plan ended: login works but writes are refused;
 * { allowed: true, grace: { endedAt, readOnlyAt } } the plan ended but the grace days keep everything working;
 * { allowed: true } normal.
 */
function accessState(r) {
  if (r.status === 'closed') return { allowed: false, closed: true, reason: 'closed' };
  if (r.status !== 'active') return { allowed: false, reason: r.suspended_reason || 'suspended' };
  if (planEnded(r)) return { allowed: true, readOnly: true, endedAt: r.trial_ends_at };
  const grace = inGrace(r);
  return grace ? { allowed: true, grace } : { allowed: true };
}

/** true when the restaurant's plan does not allow another linked device */
function deviceLimitReached(restaurantId) {
  const r = restaurants.planRow(restaurantId);
  return !!r && !check(r, 'max_devices', devices.countActive(restaurantId)).ok;
}

/** Validates the override object from the root console; throws a plain Error with a readable message. */
function validateLimits(obj) {
  const out = {};
  for (const k of Object.keys(obj || {})) {
    if (!LIMIT_KEYS[k]) throw new Error(`Unknown limit: ${k}`);
    const v = obj[k];
    if (v === null || v === '' || v === undefined) continue;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 0) throw new Error(`${LIMIT_KEYS[k].label} must be a whole number`);
    out[k] = n;
  }
  return out;
}

module.exports = { LIMIT_MSG, parse, limitsFor, check, accessState, deviceLimitReached, validateLimits };
