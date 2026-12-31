'use strict';
/** GSTR-9: annual return summary for an Indian financial year (April–March). */
const { round2 } = require('../../lib/money');
const { sumBills, byRate } = require('./bills');
const credits = require('./credits');
const { loadRange, itemQuantity } = require('./gst-data');
const { effectiveRate, gstr9Itc } = require('./itc');

/** "2025-26" -> 2025 (falls back to the current financial year). */
function financialYearStart(fyParam) {
  const now = new Date();
  const current = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
  const m = String(fyParam || '').match(/^(\d{4})-\d{2}$/);
  return m ? parseInt(m[1], 10) : current;
}

function monthlyBreakdown(bills) {
  const map = {};
  for (const b of bills) {
    const key = b.localDay.slice(0, 7);
    const m = map[key] || (map[key] = { month: key, bills: [], orders: 0 });
    m.bills.push(b);
    m.orders += b.rows.length;
  }
  return Object.values(map).sort((a, b) => a.month.localeCompare(b.month)).map((m) => {
    const s = sumBills(m.bills);
    return { month: m.month, taxable: s.taxable, cgst: s.cgst, sgst: s.sgst, tax: s.tax, orders: m.orders, sessions: s.count };
  });
}

function build({ fy, offset }) {
  const start = financialYearStart(fy);
  const label = `${start}-${String(start + 1).slice(2)}`;
  const d = loadRange({ from: `${start}-04-01`, to: `${start + 1}-03-31`, offset });
  const b2b = d.bills.filter(b => b.isB2B), b2c = d.bills.filter(b => !b.isB2B);
  const net = (a, c) => ({ ...a, taxable: round2(a.taxable - c.taxable), nonGst: round2(a.nonGst - c.nonGst), cgst: round2(a.cgst - c.cgst), sgst: round2(a.sgst - c.sgst), tax: round2(a.tax - c.tax), total: round2(a.total - c.total) });
  const all = net(sumBills(d.bills), credits.sum(d.credits));
  const sb2b = net(sumBills(b2b), credits.sum(d.credits.filter(credits.isB2B)));
  const sb2c = net(sumBills(b2c), credits.sum(d.credits.filter(n => !credits.isB2B(n))));
  const parcel = sumBills(d.bills.filter(b => b.orderType === 'parcel'));
  const rate = effectiveRate(all, d.currentRate);
  const itc = gstr9Itc(rate);

  return {
    fy: label, period: { from: d.dateFrom, to: d.dateTo },
    gstin: d.profile.gstin, legal_name: d.profile.legalName, state_name: d.profile.stateName,
    sac_code: d.profile.sacCode, tax_rate: rate,
    order_count: d.rows.length, session_count: all.count,
    outward: {
      b2b_taxable: sb2b.taxable, b2b_cgst: sb2b.cgst, b2b_sgst: sb2b.sgst,
      b2c_taxable: sb2c.taxable, b2c_cgst: sb2c.cgst, b2c_sgst: sb2c.sgst,
      total_taxable: all.taxable, total_cgst: all.cgst, total_sgst: all.sgst, total_igst: 0, total_cess: 0,
      total_incl_tax: all.total,
      dine_in_taxable: round2(all.taxable - parcel.taxable), parcel_taxable: parcel.taxable,
    },
    non_gst_value: all.nonGst,
    rate_wise: credits.netRates(byRate(d.bills), d.credits, [['taxable', 'taxable'], ['cgst', 'cgst'], ['sgst', 'sgst']]).map(r => ({ rate: r.rate, taxable: r.taxable, cgst: r.cgst, sgst: r.sgst })),
    tax_paid: { integrated_tax: 0, central_tax: all.cgst, state_ut_tax: all.sgst, cess: 0, total: all.tax },
    itc_note: itc.note, itc: itc.itc,
    hsn_summary: credits.netRates(byRate(d.bills), d.credits, [['taxable', 'taxable'], ['cgst', 'cgst'], ['sgst', 'sgst']]).map((r, i) => ({
      num: i + 1, hsn_sc: d.profile.sacCode, desc: 'Restaurant Services', uqc: 'OTH', rate: r.rate, qty: i === 0 ? itemQuantity(d.rows) : null,
      taxable: r.taxable, igst: 0, cgst: r.cgst, sgst: r.sgst, cess: 0,
    })),
    monthly_breakdown: monthlyBreakdown(d.bills),
  };
}

module.exports = { build };
