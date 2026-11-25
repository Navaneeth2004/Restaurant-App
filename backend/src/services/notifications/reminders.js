'use strict';
/** Plan-end notices (10, 5, 3 and 1 days before, then "ended"). There is no scheduler: they are written when a restaurant asks for its notifications. */
const cfg = require('../../config/env');
const { send, dateText } = require('./auto');

const DAY_MS = 86400000;
const THRESHOLDS = [1, 3, 5, 10];

/** @param r a restaurant row: { id, status, trial_ends_at } */
function remind(r) {
  if (r.status !== 'active' || !r.trial_ends_at) return;
  const end = Date.parse(r.trial_ends_at);
  if (Number.isNaN(end)) return;
  const left = Math.ceil((end - Date.now()) / DAY_MS);
  const day = dateText(r.trial_ends_at);

  if (left <= 0) {
    const effect = cfg.ENFORCE_TRIAL ? ' Until it is extended the app is read-only.' : '';
    send([r.id], { title: 'Your plan has ended', body: `Your plan ended on ${day}. Please contact support to extend it.${effect}`, key: `plan_ended:${r.id}:${r.trial_ends_at}` });
    return;
  }
  const step = THRESHOLDS.find(d => left <= d);
  if (step === undefined) return;
  send([r.id], {
    title: 'Your plan ends soon', body: `Your plan ends on ${day} (${left} day${left === 1 ? '' : 's'} left). Please contact support to extend it.`,
    key: `plan_end:${r.id}:${step}:${r.trial_ends_at}`,
  });
}

module.exports = { remind };
