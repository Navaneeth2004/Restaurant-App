'use strict';
/**
 * Credit notes inside the sales figures. A refund reduces the sales of the day its credit note was ISSUED (the same rule as the GST return),
 * so a closed day never changes afterwards. Amounts here are before tax, like the sales they are taken from.
 */
const { round2 } = require('../../lib/money');
const { dayRangeUtc } = require('../../lib/local-time');
const notes = require('../../repositories/orders/credit-notes.repo');

/** What was refunded in the local days [from, to]: { count, net, total, byMethod: Map(method -> net), byDay: Map(day -> net) }. */
function ofRange(from, to, offset) {
  const { lo, hi } = dayRangeUtc(from, to, offset);
  const all = notes.totalsBetween(lo, hi);
  return {
    count: all.count, net: all.net, total: all.total,
    byMethod: new Map(notes.byMethodBetween(lo, hi).map(r => [r.method, r.net])),
    byDay: new Map(notes.dailyBetween(lo, hi, offset).map(r => [r.day, r.net])),
  };
}

const ofDay = (offset, day) => ofRange(day, day, offset);

/** Sales per payment method less what was returned by that method. A method that only had refunds still gets its row (negative). rows: [{ payment_method, count, total }] */
function netPayments(rows, byMethod) {
  const out = rows.map(r => ({ ...r, total: round2(r.total - (byMethod.get(r.payment_method) || 0)) }));
  for (const [method, net] of byMethod) if (!rows.some(r => r.payment_method === method)) out.push({ payment_method: method, count: 0, total: round2(-net) });
  return out;
}

/** Daily sales rows [{ day, revenue, ... }] less each day's refunds; a day with only refunds gets its own row. */
function netDays(rows, byDay, empty = {}) {
  const out = rows.map(r => ({ ...r, revenue: round2(r.revenue - (byDay.get(r.day) || 0)) }));
  for (const [day, net] of byDay) if (!rows.some(r => r.day === day)) out.push({ day, revenue: round2(-net), orders: 0, ...empty });
  return out.sort((a, b) => a.day.localeCompare(b.day));
}

module.exports = { ofRange, ofDay, netPayments, netDays };
