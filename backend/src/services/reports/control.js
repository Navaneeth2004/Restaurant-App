'use strict';
/**
 * The control report: for each person, what went through their hands in a period (from the bill log and the orders): bills closed and money
 * taken, and what was given away or changed: cancels, discounts, complimentary bills, short payments, edits after closing, deletions, reprints, late
 * entries. Nobody is flagged: the owner reads the numbers, and "given away" is each person's share of what they took.
 */
const control = require('../../repositories/orders/control.repo');
const { parseJson } = require('../../lib/json');
const { round2 } = require('../../lib/money');
const { dateOrNull } = require('../../lib/input');
const { dayRangeUtc, localToday } = require('../../lib/local-time');

const NOBODY = '(not recorded)';
const amount = () => ({ count: 0, value: 0 });
const blank = (name) => ({
  name, orders: 0, bills: 0, taken: 0, cancels: amount(), discounts: amount(), complimentary: amount(), short_payments: amount(),
  edits: 0, deletes: 0, reprints: 0, late_entries: 0, approvals: 0, given_away: 0, given_away_pct: null,
});
const add = (a, value) => { a.count += 1; a.value = round2(a.value + (Number(value) || 0)); };

/** The value of one bill-log row, by kind. */
function worth(kind, d) {
  if (kind === 'cancel' || kind === 'cancel_after_print') return d.value;
  if (kind === 'discount') return d.amount;
  if (kind === 'complimentary') return d.value;
  if (kind === 'short_paid') return (d.total || 0) - (d.paid || 0);
  return 0;
}

function build(query, offset) {
  const today = localToday(offset);
  const from = dateOrNull(query.from) || today;
  const to = dateOrNull(query.to) || from;
  const { lo, hi } = dayRangeUtc(from, to < from ? from : to, offset);
  const people = new Map();
  const of = (name) => { const key = name || NOBODY; if (!people.has(key)) people.set(key, blank(key)); return people.get(key); };

  for (const r of control.billsClosed(lo, hi)) { const p = of(r.name); p.bills = r.bills; p.taken = r.taken; }
  for (const r of control.ordersTaken(lo, hi)) of(r.name).orders = r.orders;
  for (const e of control.events(lo, hi)) {
    const d = parseJson(e.detail, {}) || {};
    const p = of(e.by_name);
    if (e.kind === 'cancel' || e.kind === 'cancel_after_print') add(p.cancels, worth(e.kind, d));
    else if (e.kind === 'discount' && d.type) add(p.discounts, worth(e.kind, d));
    else if (e.kind === 'complimentary' && d.category) add(p.complimentary, worth(e.kind, d));
    else if (e.kind === 'short_paid') add(p.short_payments, worth(e.kind, d));
    else if (e.kind === 'edit') p.edits += 1;
    else if (e.kind === 'delete') p.deletes += 1;
    else if (e.kind === 'reprint') p.reprints += 1;
    else if (e.kind === 'late_entry') p.late_entries += 1;
    if (e.approved_by) of(e.approved_by).approvals += 1;
  }
  const rows = [...people.values()].map((p) => {
    const given = round2(p.cancels.value + p.discounts.value + p.complimentary.value + p.short_payments.value);
    return { ...p, given_away: given, given_away_pct: p.taken > 0 ? round2((given / p.taken) * 100) : null };
  }).sort((a, b) => b.given_away - a.given_away || b.taken - a.taken);
  return { from, to: to < from ? from : to, staff: rows };
}

module.exports = { build };
