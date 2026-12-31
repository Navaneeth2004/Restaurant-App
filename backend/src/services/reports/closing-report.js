'use strict';
/** The text of the daily closing report: one local day of the current restaurant, counted per visit (bill). */
const { round2 } = require('../../lib/money');
const { localDMY, dayRangeUtc } = require('../../lib/local-time');
const revenue = require('../billing/revenue-data');
const ctx = require('../../db/context');
const stock = require('../inventory/stock');
const { blockedBy } = require('../features/resolve');
const control = require('./control');
const shifts = require('../../repositories/shifts/shifts.repo');
const collected = require('./collected');
const customers = require('../customers');

const PAYMENT = { cash: 'Cash', upi: 'UPI', card: 'Card', cheque: 'Cheque', split: 'Split payment', account: 'On customer account', unknown: 'Other' };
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

/** Who gave away money today (cancels, discounts, free bills, short payments), when the owner can see the control report. Never stops the report. */
function controlLines(day, offset, money) {
  try {
    const { restaurant } = ctx.get();
    if (restaurant && blockedBy(restaurant, ['reports.deleted'])) return [];
    const rows = control.build({ from: day, to: day }, offset).staff.filter(p => p.given_away > 0);
    if (!rows.length) return [];
    return ['', 'Given away today (cancels, discounts, free bills, short payments):',
      ...rows.map(p => `  ${p.name}: ${money(p.given_away)}${p.given_away_pct !== null ? ` (${p.given_away_pct}% of what they took)` : ''}`)];
  } catch (e) { return []; }
}

/** The cash shifts closed today, with any difference between the count and what the drawer should hold. Never stops the report. */
function shiftLines(day, offset, money) {
  try {
    const { restaurant } = ctx.get();
    if (restaurant && blockedBy(restaurant, ['reports.history'])) return [];
    const { lo, hi } = dayRangeUtc(day, day, offset);
    const closed = shifts.closedBetween(lo, hi);
    const open = shifts.current();
    if (!closed.length && !open) return [];
    const line = (s) => (Math.abs(s.difference) < 0.01 ? 'drawer matched' : `${s.difference > 0 ? 'over' : 'short'} by ${money(Math.abs(s.difference))}`);
    return ['', 'Cash shifts:',
      ...closed.map(s => `  ${s.opened_by || 'Staff'}: counted ${money(s.counted_cash)}, expected ${money(s.expected_cash)} (${line(s)})${s.khata_cash ? `, customers paid ${money(s.khata_cash)} in cash` : ''}${s.cash_refunds ? `, refunded ${money(s.cash_refunds)} in cash` : ''}`),
      ...(open ? ['  A shift is still open.'] : [])];
  } catch (e) { return []; }
}

/** What customers owe and the advances held for them, in all (not just today). Nothing when there is none. Never stops the report. */
function accountLines(money) {
  try {
    const t = customers.totals();
    if (!t.owed && !t.advances) return [];
    return ['', 'Customer accounts:', ...(t.owed ? [`  Owed to you: ${money(t.owed)}`] : []), ...(t.advances ? [`  Advances you hold: ${money(t.advances)}`] : [])];
  } catch (e) { return []; }
}

/** Money customers paid into their accounts today, by method. It is not a sale. Nothing when there is none. Never stops the report. */
function collectedLines(day, offset, money) {
  try {
    const c = collected.ofDay(offset, day);
    if (!c.count) return [];
    return ['', 'Collected from customer accounts (not sales):', ...c.byMethod.map(m => `  ${PAYMENT[m.method] || m.method}: ${m.count} payment${m.count === 1 ? '' : 's'}, ${money(m.total)}`)];
  } catch (e) { return []; }
}

/** @param day local date YYYY-MM-DD @returns { subject, text } */
function build(day, offset) {
  const r = revenue.build({ from: day, to: day, offset });
  const money = (n) => `${r.profile.currency}${round2(n).toFixed(2)}`;
  const title = `${r.profile.restaurantName} — ${localDMY(`${day}T12:00:00Z`, 0)}`;
  const lines = [`Daily closing report`, title, ''];

  if (r.summary.orders === 0 && r.summary.creditNotes.count === 0) {
    lines.push('No bills were closed today.');
  } else {
    lines.push(
      `Bills: ${r.summary.orders}`,
      `Items sold: ${r.summary.itemsSold}`,
      `Sales (before tax${r.summary.creditNotes.count ? ', after refunds' : ''}): ${money(r.summary.revenue)}`,
      ...(r.summary.creditNotes.count ? [`Refunds (credit notes): ${r.summary.creditNotes.count}, ${money(r.summary.refunds)} before tax`] : []),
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
  lines.push(...controlLines(day, offset, money), ...collectedLines(day, offset, money), ...shiftLines(day, offset, money), ...accountLines(money), ...lowStockLines());
  return { subject: `Daily closing report — ${title}`, text: lines.join('\n') };
}

module.exports = { build };
