'use strict';
/**
 * Sends the daily closing report by email. A scheduler wakes every few minutes; a restaurant is due once its local
 * clock has passed its chosen time and the report for that local day was not sent yet (remembered in `report_last_sent`,
 * so a restart never sends it twice). Switched by root through the 'reports.daily_email' feature. Email is the first
 * channel: another one (WhatsApp) only needs its own sender next to `mailer.send`.
 */
const cfg = require('../../config/env');
const ctx = require('../../db/context');
const owners = require('../../repositories/central/owners.repo');
const restaurants = require('../../repositories/central/restaurants.repo');
const settings = require('../../repositories/catalog/settings.repo');
const features = require('../features/resolve');
const limits = require('../restaurants/limits');
const mailer = require('../mail/mailer');
const { fail } = require('../../lib/http');
const { localToday, parseOffset, businessOffset } = require('../../lib/local-time');
const { build } = require('./closing-report');

const FEATURE_KEY = 'reports.daily_email';
const TICK_MS = 5 * 60000;
const RETRY_MS = 15 * 60000;
const retryAt = new Map(); // restaurantId -> time of the next attempt after a failed send (one entry per restaurant at most)

const minutesOf = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };

/** Sends the report for the current restaurant's business day (today) to `to`. `offset` files the days (see lib/local-time). Needs the restaurant context. */
async function sendReport(to, offset) {
  const { subject, text } = build(localToday(offset), offset);
  await mailer.send({ to, subject, text });
}

/** true when the report was sent for this restaurant now */
async function sendIfDue(r, nowMs) {
  const s = settings.all();
  const stored = settings.get('tz_offset_min');
  if (s.report_email_enabled !== 'true' || stored === null || stored === '') return false;
  const to = s.report_email_to || r.owner_email;
  const clock = parseOffset(stored);
  const offset = businessOffset(clock);      // the day is the business day, the send time is the real clock
  const day = localToday(offset);
  const local = new Date(nowMs + clock * 60000);
  if (settings.get('report_last_sent') === day) return false;
  if (local.getUTCHours() * 60 + local.getUTCMinutes() < minutesOf(s.report_email_time)) return false;
  if (!to || (retryAt.get(r.id) || 0) > nowMs) return false;
  try {
    await sendReport(to, offset);
    settings.set('report_last_sent', day);
    retryAt.delete(r.id);
    return true;
  } catch (e) {
    retryAt.set(r.id, nowMs + RETRY_MS);
    console.error(`[DailyReport] ${r.id}: ${e.message}`);
    return false;
  }
}

/** "Send me a test": today's report so far, to the chosen address (or the owner's), whatever the schedule says. @returns the address */
async function sendTest(restaurantId, offset) {
  const owner = owners.byId(restaurants.byId(restaurantId).owner_id);
  const to = settings.get('report_email_to') || (owner && owner.email);
  if (!to) fail(400, 'There is no email address to send to. Enter one above.');
  await sendReport(to, offset);
  return to;
}

/** Checks every restaurant once. @returns how many reports were sent */
async function runDue(nowMs = Date.now()) {
  let sent = 0;
  for (const r of restaurants.reportTargets()) {
    const state = limits.accessState(r);
    if (!state.allowed || state.readOnly || features.blockedBy(r, [FEATURE_KEY])) continue;
    try { if (await ctx.run({ restaurantId: r.id }, () => sendIfDue(r, nowMs))) sent += 1; }
    catch (e) { console.error(`[DailyReport] ${r.id}: ${e.message}`); }
  }
  return sent;
}

/** Checks now and then every few minutes; never stops the server. */
function schedule() {
  if (cfg.IS_TEST) return;
  setInterval(() => { runDue().catch(e => console.error('[DailyReport] failed:', e.message)); }, TICK_MS).unref();
}

module.exports = { runDue, schedule, sendTest };
