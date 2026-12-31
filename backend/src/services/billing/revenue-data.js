'use strict';
/** Revenue report data: per-visit (bill) accounting with each visit's own tax rate and the restaurant's local dates. */
const { round2 } = require('../../lib/money');
const { loadRange } = require('./gst-data');
const credits = require('./credits');
const refunds = require('../reports/refunds');
const { localDayOf } = require('../../lib/local-time');

const bump = (map, key, init) => map[key] || (map[key] = init);

/** Each day less the credit notes issued that day (their net value, tax and total); a day with only refunds gets its own row. */
function refundedDays(days, notes, offset) {
  const map = new Map(days.map(r => [r.date, { ...r }]));
  for (const n of notes) {
    const date = localDayOf(n.created_at, offset);
    const row = map.get(date) || { date, revenue: 0, orders: 0, items_sold: 0, tax: 0, total_incl_tax: 0 };
    row.revenue -= n.taxable + n.non_gst; row.tax -= n.tax; row.total_incl_tax -= n.total;
    map.set(date, row);
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/** Sales per payment method less what was returned by that method. */
function refundedPayments(rows, notes) {
  const byMethod = new Map();
  for (const n of notes) byMethod.set(n.refund_method, (byMethod.get(n.refund_method) || 0) + n.taxable + n.non_gst);
  return refunds.netPayments(rows.map(r => ({ payment_method: r.method, count: r.count, total: r.revenue })), byMethod)
    .map(r => ({ method: r.payment_method, count: r.count, revenue: r.total }));
}

function build({ from, to, offset }) {
  const d = loadRange({ from, to, offset, withItems: true });
  const daily = {}, itemMap = {}, payMap = {};
  const types = { dine_in: { count: 0, revenue: 0 }, parcel: { count: 0, revenue: 0 } };
  let totalItems = 0;

  for (const b of d.bills) {
    const qty = b.items.reduce((s, i) => s + i.quantity, 0);
    totalItems += qty;
    const day = bump(daily, b.localDay, { date: b.localDay, revenue: 0, orders: 0, items_sold: 0, tax: 0, total_incl_tax: 0 });
    day.revenue += b.net; day.orders += 1; day.items_sold += qty; day.tax += b.tax; day.total_incl_tax += b.total;

    for (const i of b.items) {
      const it = bump(itemMap, i.name, { name: i.name, qty_sold: 0, revenue: 0 });
      it.qty_sold += i.quantity; it.revenue += i.price * i.quantity;
    }
    const method = b.paymentMethod || 'unknown';
    const pay = bump(payMap, method, { method, count: 0, revenue: 0 });
    pay.count += 1; pay.revenue += b.net;
    types[b.orderType].count += 1; types[b.orderType].revenue += b.net;
  }

  const sum = (f) => round2(d.bills.reduce((s, b) => s + f(b), 0));
  const back = credits.sum(d.credits);
  const refundNet = round2(back.taxable + back.nonGst);
  const revenue = round2(sum(b => b.net) - refundNet);
  const summary = {
    revenue, refunds: refundNet, tax: round2(sum(b => b.tax) - back.tax), totalInclTax: round2(sum(b => b.total) - back.total), amountPaid: sum(b => b.amountPaid),
    discount: sum(b => b.discount), charges: sum(b => b.charges), nonGst: sum(b => b.nonGst),
    complimentary: { count: d.compBills.length, value: round2(d.compBills.reduce((s, b) => s + b.waived, 0)) },
    creditNotes: back,
    orders: d.bills.length, itemsSold: totalItems, avgOrder: d.bills.length ? revenue / d.bills.length : 0,
  };

  return {
    period: { from: d.dateFrom, to: d.dateTo }, offset, profile: d.profile, bills: d.bills, summary, types,
    daily: refundedDays(Object.values(daily), d.credits, offset).map(r => ({ ...r, revenue: round2(r.revenue), tax: round2(r.tax), total_incl_tax: round2(r.total_incl_tax) })),
    topItems: Object.values(itemMap).sort((a, b) => b.revenue - a.revenue),
    payments: refundedPayments(Object.values(payMap), d.credits).sort((a, b) => b.revenue - a.revenue),
  };
}

module.exports = { build };
