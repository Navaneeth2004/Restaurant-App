'use strict';
/**
 * Starts the day for portion counts by itself: once a restaurant's local clock passes the time its admin chose, every counted
 * item with a start amount goes back to it (once per local day, remembered in `counts_last_reset`). Same schedule as the daily
 * report. It only touches counts, never orders.
 */
const cfg = require('../../config/env');
const ctx = require('../../db/context');
const restaurants = require('../../repositories/central/restaurants.repo');
const settings = require('../../repositories/catalog/settings.repo');
const features = require('../features/resolve');
const limits = require('../restaurants/limits');
const counts = require('./counts');
const { localToday, parseOffset, businessOffset } = require('../../lib/local-time');

const KEY = 'inventory.counts';
const TICK_MS = 5 * 60000;
const minutesOf = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/** true when the day was started for this restaurant now */
function resetIfDue(nowMs) {
  const s = settings.all();
  const stored = settings.get('tz_offset_min');
  if (s.counts_auto_reset !== 'true' || stored === null || stored === '') return false;
  const clock = parseOffset(stored);
  const day = localToday(businessOffset(clock));          // counts belong to the business day; the reset time is the real clock
  const local = new Date(nowMs + clock * 60000);
  if (settings.get('counts_last_reset') === day) return false;
  if (local.getUTCHours() * 60 + local.getUTCMinutes() < minutesOf(s.counts_reset_time)) return false;
  counts.startOfDay();
  settings.set('counts_last_reset', day);
  return true;
}

/** Checks every restaurant once. @returns how many restaurants had their day started */
function runDue(nowMs = Date.now()) {
  let n = 0;
  for (const r of restaurants.reportTargets()) {
    const state = limits.accessState(r);
    if (!state.allowed || state.readOnly || features.blockedBy(r, [KEY])) continue;
    try { if (ctx.run({ restaurantId: r.id, restaurant: r }, () => resetIfDue(nowMs))) n += 1; }
    catch (e) { console.error(`[CountsStartOfDay] ${r.id}: ${e.message}`); }
  }
  return n;
}

function schedule() {
  if (cfg.IS_TEST) return;
  setInterval(() => { try { runDue(); } catch (e) { console.error('[CountsStartOfDay] failed:', e.message); } }, TICK_MS).unref();
}

module.exports = { runDue, schedule };
