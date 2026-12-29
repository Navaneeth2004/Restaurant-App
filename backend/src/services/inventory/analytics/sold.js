'use strict';
/** What was sold (from the closed bills) and how the counted items did day by day. */
const { round2 } = require('../../../lib/money');
const revenue = require('../../billing/revenue-data');
const counts = require('../../../repositories/inventory/count-days.repo');
const menu = require('../../../repositories/catalog/menu.repo');
const { localToday } = require('../../../lib/local-time');

const bump = (map, key, init) => map[key] || (map[key] = init);

function sold({ from, to, offset }) {
  const r = revenue.build({ from, to, offset });
  const total = r.topItems.reduce((s, i) => s + i.revenue, 0);
  const prices = Object.fromEntries(menu.list().map(m => [m.id, m]));
  const today = localToday(offset);
  const perItem = {};
  const days = counts.range(from, to).map(d => {
    const item = prices[d.menu_item_id];
    const left = Math.max(0, d.start_qty - d.sold);
    const done = d.day < today;
    const row = { day: d.day, name: d.name || 'Removed item', start: d.start_qty, sold: d.sold, left, sold_out_at: d.sold_out_at, leftover: done ? left : null, leftover_value: done && item ? round2(left * item.price) : 0 };
    const s = bump(perItem, row.name, { name: row.name, days: 0, sold: 0, started: 0, days_sold_out: 0, leftover: 0, leftover_value: 0 });
    s.days += 1; s.sold += d.sold; s.started += d.start_qty; if (d.sold_out_at) s.days_sold_out += 1;
    s.leftover += row.leftover || 0; s.leftover_value += row.leftover_value;
    return row;
  });
  return {
    summary: { sales: r.summary.revenue, bills: r.summary.orders, items_sold: r.summary.itemsSold, avg_bill: round2(r.summary.avgOrder) },
    items: r.topItems.map(i => ({ name: i.name, qty_sold: i.qty_sold, revenue: round2(i.revenue), share: total ? Math.round((i.revenue / total) * 1000) / 10 : 0 })),
    daily: r.daily.map(d => ({ date: d.date, sales: d.revenue, bills: d.orders, items_sold: d.items_sold })),
    counted_days: days,
    counted_items: Object.values(perItem).map(s => ({ ...s, leftover_value: round2(s.leftover_value), avg_sold: s.days ? Math.round((s.sold / s.days) * 10) / 10 : 0 })).sort((a, b) => b.sold - a.sold),
    currency: r.profile.currency,
  };
}

module.exports = { sold };
