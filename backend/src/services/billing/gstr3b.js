'use strict';
/** GSTR-3B: monthly summary return. */
const { round2 } = require('../../lib/money');
const { sumBills, byRate } = require('./bills');
const credits = require('./credits');
const { effectiveRate, gstr3bItc } = require('./itc');

const RATE_FIELDS = [['taxable', 'taxable'], ['cgst', 'cgst'], ['sgst', 'sgst']];

/** What was supplied less what credit notes took back (a credit note counts in the month it is dated). */
function net(a, c) { return { taxable: round2(a.taxable - c.taxable), nonGst: round2(a.nonGst - c.nonGst), cgst: round2(a.cgst - c.cgst), sgst: round2(a.sgst - c.sgst), tax: round2(a.tax - c.tax), total: round2(a.total - c.total), count: a.count }; }

function build(d) {
  const all = net(sumBills(d.bills), credits.sum(d.credits));
  const b2b = net(sumBills(d.bills.filter(b => b.isB2B)), credits.sum(d.credits.filter(credits.isB2B)));
  const rate = effectiveRate(all, d.currentRate);
  return {
    period: { from: d.dateFrom, to: d.dateTo },
    gstin: d.profile.gstin, legal_name: d.profile.legalName, tax_rate: rate,
    outward_taxable: {
      total_taxable_value: all.taxable, integrated_tax: 0, central_tax: all.cgst, state_ut_tax: all.sgst,
      cess: 0, total_tax: all.tax, total_incl_tax: all.total,
    },
    non_gst_outward: all.nonGst,
    rate_wise: credits.netRates(byRate(d.bills), d.credits, RATE_FIELDS).map(r => ({ rate: r.rate, taxable_value: r.taxable, central_tax: r.cgst, state_ut_tax: r.sgst })),
    intrastate_b2c: {
      taxable_value: round2(all.taxable - b2b.taxable), central_tax: round2(all.cgst - b2b.cgst), state_ut_tax: round2(all.sgst - b2b.sgst),
    },
    intrastate_b2b: { taxable_value: b2b.taxable, central_tax: b2b.cgst, state_ut_tax: b2b.sgst, invoice_count: b2b.count },
    itc_claimed: gstr3bItc(rate),
    tax_paid: { integrated_tax: 0, central_tax: all.cgst, state_ut_tax: all.sgst, cess: 0 },
    order_count: all.count,
  };
}

module.exports = { build };
