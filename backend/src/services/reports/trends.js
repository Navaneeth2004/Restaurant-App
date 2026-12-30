'use strict';
const reports = require('../../repositories/orders/reports.repo');
const settings = require('../../repositories/catalog/settings.repo');
const { billOf, summaryOf } = require('../billing/bill-lines');
const { limitParam, dateOrNull } = require('../../lib/input');

/** An ISO timestamp ("load older" starts at the oldest bill already shown), else null. */
const isoOrNull = (v) => {
  const s = String(v || '');
  return /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(s) && !Number.isNaN(new Date(s).getTime()) ? s : null;
};

/**
 * Each visit (the rounds sharing a session) gets its finished bill on ONE of its rows (`bill`): discount, charges, tax per rate and
 * total as the server worked them out, so a closed visit is shown with the figures that were charged, whatever has changed since.
 */
function withBills(rows) {
  const groups = new Map();
  for (const o of rows) {
    const key = o.session_id ? `${o.table_id}|${o.session_id}` : `single|${o.id}`;
    groups.set(key, [...(groups.get(key) || []), o]);
  }
  const fallback = settings.taxPercent();
  for (const group of groups.values()) {
    const snap = group.find(o => typeof o.tax_percent_snapshot === 'number');
    const b = billOf(group, { rate: snap ? snap.tax_percent_snapshot : fallback });
    group[0].bill = summaryOf(b);
  }
  return rows;
}

const history = (query, offset) => withBills(reports.history({
  from: dateOrNull(query.from), to: dateOrNull(query.to), limit: limitParam(query.limit, 200, 1000), offset, before: isoOrNull(query.before),
}));

const revenueChart = (offset) => reports.revenueByDay(offset);

module.exports = { history, revenueChart };
