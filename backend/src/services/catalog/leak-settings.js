'use strict';
/**
 * Leak Guard (owner-only settings): which things alert the owner at once, and from what amount.
 *   leak_alerts          'true' = alerts are on (default 'false': nothing changes until the owner turns it on)
 *   leak_email           'true' (default) = also email the owner; 'false' = only the screen alert
 *   leak_cancel / leak_comp / leak_delete / leak_credit / leak_edit / leak_late   'true' (default) = alert on that event
 *   leak_discount_amount / leak_short_amount / leak_shift_diff   alert from this amount up ('' = never, 0 = every one)
 */
const { fail } = require('../../lib/http');
const settings = require('../../repositories/catalog/settings.repo');

const FLAGS = ['leak_alerts', 'leak_email', 'leak_cancel', 'leak_comp', 'leak_delete', 'leak_credit', 'leak_edit', 'leak_late'];
const AMOUNTS = { leak_discount_amount: 500, leak_short_amount: 100, leak_shift_diff: 100 };
const MAX_AMOUNT = 10000000;
const LABEL = { leak_discount_amount: 'discount', leak_short_amount: 'short payment', leak_shift_diff: 'cash difference' };

function clean(accepted) {
  for (const key of FLAGS) if (key in accepted) accepted[key] = accepted[key] === 'true' ? 'true' : 'false';
  for (const key of Object.keys(AMOUNTS)) {
    if (!(key in accepted)) continue;
    const text = String(accepted[key]).trim();
    if (text === '') { accepted[key] = ''; continue; }
    const n = Number(text);
    if (!Number.isFinite(n) || n < 0 || n > MAX_AMOUNT) fail(400, `The ${LABEL[key]} amount for alerts must be 0 or more (or empty for never).`);
    accepted[key] = String(n);
  }
}

const flag = (key, fallback) => { const v = settings.get(key); return v === null || v === undefined || v === '' ? fallback : v === 'true'; };
const amount = (key) => {
  const v = settings.get(key);
  if (v === null || v === undefined) return AMOUNTS[key];            // never set: the suggested amount
  return v === '' ? null : Number(v);                                   // set to empty: never
};

/** @returns { on, email, cancel, comp, delete, credit, edit, late, discount, short, shiftDiff } (an amount of null = never) */
function read() {
  return {
    on: flag('leak_alerts', false), email: flag('leak_email', true),
    cancel: flag('leak_cancel', true), comp: flag('leak_comp', true), delete: flag('leak_delete', true),
    credit: flag('leak_credit', true), edit: flag('leak_edit', true), late: flag('leak_late', true),
    discount: amount('leak_discount_amount'), short: amount('leak_short_amount'), shiftDiff: amount('leak_shift_diff'),
  };
}

module.exports = { clean, read, DEFAULT_AMOUNTS: AMOUNTS };
