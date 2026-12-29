'use strict';
/** The text of the daily closing report: one local day of the current restaurant, counted per visit (bill). */
const { round2 } = require('../../lib/money');
const { localDMY } = require('../../lib/local-time');
const revenue = require('../billing/revenue-data');
const ctx = require('../../db/context');
const stock = require('../inventory/stock');
const { blockedBy } = require('../features/resolve');

const PAYMENT = { cash: 'Cash', upi: 'UPI', card: 'Card', cheque: 'Cheque', split: 'Split payment', unknown: 'Other' };
const TOP_ITEMS = 5;

/** Ingredients at or below their low-stock level; nothing when the feature is off or there is none. Never stops the report. */
function lowStockLines() {
  try {
    const { restaurant } = ctx.get();
    if (restaurant && blockedBy(restaurant, ['inventory.stock'])) return [];
    const low = stock.lowList();
    return low.length ? ['', 'Low stock:', ...low.map(i => `  ${i.name}: ${i.stock} ${i.unit} left`)] : [];
  } catch (e) { return []; }
}

/** @param day local date YYYY-MM-DD @returns { subject, text } */
function build(day, offset) {
  const r = revenue.build({ from: day, to: day, offset });
  const money = (n) => `${r.profile.currency}${round2(n).toFixed(2)}`;
  const title = `${r.profile.restaurantName} — ${localDMY(`${day}T12:00:00Z`, 0)}`;
  const lines = [`Daily closing report`, title, ''];

  if (r.summary.orders === 0) {
    lines.push('No bills were closed today.');
  } else {
    lines.push(
      `Bills: ${r.summary.orders}`,
      `Items sold: ${r.summary.itemsSold}`,
      `Sales (before tax): ${money(r.summary.revenue)}`,
      `Tax: ${money(r.summary.tax)}`,
      `Total with tax: ${money(r.summary.totalInclTax)}`,
      `Average bill (before tax): ${money(r.summary.avgOrder)}`,
      '',
      `Dine-in: ${r.types.dine_in.count} bills, ${money(r.types.dine_in.revenue)}`,
      `Parcel: ${r.types.parcel.count} bills, ${money(r.types.parcel.revenue)}`,
      '', 'Payments (before tax):',
      ...r.payments.map(p => `  ${PAYMENT[p.method] || p.method}: ${p.count} bills, ${money(p.revenue)}`),
      '', 'Top items:',
      ...r.topItems.slice(0, TOP_ITEMS).map(i => `  ${i.name} x ${i.qty_sold}  (${money(i.revenue)})`),
    );
  }
  lines.push(...lowStockLines());
  return { subject: `Daily closing report — ${title}`, text: lines.join('\n') };
}

module.exports = { build };
