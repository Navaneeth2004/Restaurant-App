'use strict';
/** Advanced analytics: one period, compared with the equally long period before it. Dates are the restaurant's LOCAL days. */
const { fail } = require('../../lib/http');
const { dateOrNull } = require('../../lib/input');
const { round2 } = require('../../lib/money');
const { addDaysStr, dayRangeUtc, localToday } = require('../../lib/local-time');
const analytics = require('../../repositories/orders/analytics.repo');
const reports = require('../../repositories/orders/reports.repo');
const refunds = require('./refunds');

const MAX_DAYS = 366;
const DAY_MS = 86400000;
const MINUTE_MS = 60000;

function resolveRange(query, offset) {
  const to = dateOrNull(query.to) || localToday(offset);
  const from = dateOrNull(query.from) || addDaysStr(to, -29);
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS) + 1;
  if (days < 1) fail(400, '"From" is after "To".');
  if (days > MAX_DAYS) fail(400, `Choose a period of at most ${MAX_DAYS} days.`);
  return { from, to, days };
}

function summary(range, back) {
  const t = analytics.totals(range.lo, range.hi);
  const revenue = round2(t.revenue - back.net);
  return {
    revenue, refunds: back.net, visits: t.visits, avg_bill: t.visits ? round2(revenue / t.visits) : 0,
    avg_minutes: t.avg_minutes === null ? null : Math.round(t.avg_minutes),
  };
}

/** Visits per (weekday 0=Sunday, local hour). */
function heatmap(starts, offset) {
  const cells = new Map();
  for (const at of starts) {
    const local = new Date(Date.parse(at) + offset * MINUTE_MS);
    const key = `${local.getUTCDay()}|${local.getUTCHours()}`;
    cells.set(key, (cells.get(key) || 0) + 1);
  }
  return [...cells].map(([key, visits]) => {
    const [weekday, hour] = key.split('|').map(Number);
    return { weekday, hour, visits };
  });
}

/** Adds each row's share (in percent) of the total revenue. */
function withShare(rows) {
  const total = rows.reduce((s, r) => s + r.revenue, 0);
  return rows.map(r => ({ ...r, revenue: round2(r.revenue), share: total > 0 ? round2((r.revenue / total) * 100) : 0 }));
}

/**
 * @param offset the offset the days are filed by (business day, see lib/local-time)
 * @param clockOffset the real time-zone offset: the heatmap shows real clock hours
 */
function build(query, offset, clockOffset = offset) {
  const { from, to, days } = resolveRange(query, offset);
  const prevFrom = addDaysStr(from, -days);
  const prevTo = addDaysStr(from, -1);
  const cur = dayRangeUtc(from, to, offset);
  const prev = dayRangeUtc(prevFrom, prevTo, offset);
  const back = refunds.ofRange(from, to, offset);
  return {
    period: { from, to, days }, previous: { from: prevFrom, to: prevTo },
    current: summary(cur, back), prior: summary(prev, refunds.ofRange(prevFrom, prevTo, offset)),
    daily: refunds.netDays(analytics.daily(cur.lo, cur.hi, offset), back.byDay).map(r => ({ day: r.day, revenue: round2(r.revenue), orders: r.orders })),
    heatmap: heatmap(analytics.visitStarts(cur.lo, cur.hi), clockOffset),
    items: withShare(analytics.items(cur.lo, cur.hi)),
    categories: withShare(analytics.categories(cur.lo, cur.hi)).map(({ label, ...rest }) => ({ name: label, ...rest })),
    payments: refunds.netPayments(reports.paymentBreakdownRange(cur.lo, cur.hi), back.byMethod).map(p => ({ method: p.payment_method || 'unknown', count: p.count, revenue: round2(p.total) })),
    types: analytics.types(cur.lo, cur.hi).map(t => ({ type: t.type, count: t.count, revenue: round2(t.revenue) })),
  };
}

module.exports = { build };
