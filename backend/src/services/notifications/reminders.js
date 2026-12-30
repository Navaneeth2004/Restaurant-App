'use strict';
/**
 * Plan-end notices. Before the end: 10, 5, 3 and 1 days ahead. With ENFORCE_TRIAL and grace days: "ended, you can keep working until D",
 * then 3 and 1 days before read-only starts, then "now read-only". There is no scheduler: they are written when a restaurant asks for its notifications.
 */
const cfg = require('../../config/env');
const limits = require('../restaurants/limits');
const { send, dateText } = require('./auto');

const DAY_MS = 86400000;
const THRESHOLDS = [1, 3, 5, 10];
const GRACE_THRESHOLDS = [1, 3];
const plural = (n) => `${n} day${n === 1 ? '' : 's'}`;
const firstReached = (steps, left) => steps.find(d => left <= d);

function beforeEnd(r, left, day) {
  const step = firstReached(THRESHOLDS, left);
  if (step === undefined) return;
  const grace = cfg.ENFORCE_TRIAL && cfg.PLAN_GRACE_DAYS > 0 ? ` After that you can keep working for ${plural(cfg.PLAN_GRACE_DAYS)}, then the app becomes read-only.` : '';
  send([r.id], {
    title: 'Your plan ends soon', body: `Your plan ends on ${day} (${plural(left)} left).${grace} Please contact support to extend it.`,
    key: `plan_end:${r.id}:${step}:${r.trial_ends_at}`,
  });
}

function duringGrace(r, grace, day) {
  const stop = dateText(grace.readOnlyAt);
  send([r.id], {
    title: 'Your plan has ended',
    body: `Your plan ended on ${day}. You can keep working until ${stop}. After that the app becomes read-only until the plan is extended. Please contact support to extend it.`,
    key: `plan_grace:${r.id}:${r.trial_ends_at}`,
  });
  const left = Math.ceil((Date.parse(grace.readOnlyAt) - Date.now()) / DAY_MS);
  const step = firstReached(GRACE_THRESHOLDS.filter(d => d < cfg.PLAN_GRACE_DAYS), left);
  if (step === undefined) return;
  send([r.id], {
    title: 'Read-only mode starts soon', body: `Your plan ended on ${day}. The app becomes read-only on ${stop} (${plural(left)} left). Please contact support to extend it.`,
    key: `plan_grace_end:${r.id}:${step}:${r.trial_ends_at}`,
  });
}

/** @param r a restaurant row: { id, status, trial_ends_at } */
function remind(r) {
  if (r.status !== 'active' || !r.trial_ends_at) return;
  const end = Date.parse(r.trial_ends_at);
  if (Number.isNaN(end)) return;
  const left = Math.ceil((end - Date.now()) / DAY_MS);
  const day = dateText(r.trial_ends_at);
  if (left > 0) { beforeEnd(r, left, day); return; }

  const state = limits.accessState(r);
  if (state.grace) { duringGrace(r, state.grace, day); return; }
  const effect = state.readOnly ? ' The app is now read-only until it is extended.' : '';
  send([r.id], { title: 'Your plan has ended', body: `Your plan ended on ${day}.${effect} Please contact support to extend it.`, key: `plan_ended:${r.id}:${r.trial_ends_at}` });
}

module.exports = { remind };
