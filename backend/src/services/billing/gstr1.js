'use strict';
/** GSTR-1: outward supplies. B2B = bills with a customer GSTIN, B2CS = everything else (aggregated). */
const { round2 } = require('../../lib/money');
const { fail } = require('../../lib/http');
const { localDMY } = require('../../lib/local-time');
const { sumBills, byRate, invoiceLabel } = require('./bills');
const { itemQuantity } = require('./gst-data');

/** MMYYYY of the END of the period (a quarterly filer files under the quarter's last month). */
const returnPeriod = (date) => `${date.slice(5, 7)}${date.slice(0, 4)}`;
const split = (bills) => ({ b2b: bills.filter(b => b.isB2B), b2c: bills.filter(b => !b.isB2B) });

function b2csRows(bills, stateCode) {
  const map = {};
  for (const b of bills) {
    for (const s of b.slabs.filter(x => x.mode === 'gst')) {
      const key = `${s.rate}|${stateCode}`;
      if (!map[key]) map[key] = { sply_ty: 'INTRA', typ: 'OE', pos: stateCode, rt: s.rate, txval: 0, iamt: 0, camt: 0, samt: 0, csamt: 0 };
      map[key].txval = round2(map[key].txval + s.taxable);
      map[key].camt = round2(map[key].camt + s.cgst);
      map[key].samt = round2(map[key].samt + s.sgst);
    }
  }
  return Object.values(map).sort((a, b) => a.rt - b.rt);
}

function b2bRows(bills, d) {
  const byGstin = {};
  for (const b of bills) {
    if (!byGstin[b.gstin]) byGstin[b.gstin] = { ctin: b.gstin, inv: [] };
    byGstin[b.gstin].inv.push({
      inum: b.invoiceLabel, idt: localDMY(b.closedAt, d.offset), val: b.total,
      pos: d.profile.stateCode, rchrg: 'N', inv_typ: 'R',
      itms: b.slabs.filter(s => s.mode === 'gst').map((s, i) => ({ num: i + 1, itm_det: {
        ty: 'G', hsn_sc: d.profile.sacCode, txval: s.taxable, irt: s.rate, iamt: 0,
        crt: s.rate / 2, camt: s.cgst, srt: s.rate / 2, samt: s.sgst, csrt: 0, csamt: 0 } })),
    });
  }
  return Object.values(byGstin);
}

/** Series actually issued in the period: first/last invoice number, how many numbers are missing (deleted/cancelled). */
function documentsIssued(bills) {
  const nums = bills.map(b => b.invoiceNo).filter(n => n != null);
  if (!nums.length) return [];
  const lo = nums.reduce((a, n) => Math.min(a, n), nums[0]);
  const hi = nums.reduce((a, n) => Math.max(a, n), nums[0]);
  const total = hi - lo + 1;
  return [{ num: 1, from: invoiceLabel(lo), to: invoiceLabel(hi), totnum: total, cancel: total - nums.length, net_issue: nums.length }];
}

/** Table 8: supplies that carry no GST (liquor ...), split into registered (B2B) and unregistered (B2C) buyers. */
function nilRows(bills) {
  const b2b = round2(bills.filter(b => b.isB2B).reduce((s, b) => s + b.nonGst, 0));
  const b2c = round2(bills.filter(b => !b.isB2B).reduce((s, b) => s + b.nonGst, 0));
  return [
    ...(b2b ? [{ sply_ty: 'INTRB2B', expt_amt: 0, nil_amt: 0, ngsup_amt: b2b }] : []),
    ...(b2c ? [{ sply_ty: 'INTRB2C', expt_amt: 0, nil_amt: 0, ngsup_amt: b2c }] : []),
  ];
}

function preview(d) {
  const { b2b, b2c } = split(d.bills);
  const all = sumBills(d.bills), sb2b = sumBills(b2b), sb2c = sumBills(b2c);
  const qty = itemQuantity(d.rows);
  const fields = (s) => ({ invoice_count: s.count, taxable_value: s.taxable, central_tax: s.cgst, state_ut_tax: s.sgst });
  return {
    period: { from: d.dateFrom, to: d.dateTo }, return_period: returnPeriod(d.dateTo),
    gstin: d.profile.gstin, legal_name: d.profile.legalName, state_name: d.profile.stateName,
    state_code: d.profile.stateCode, sac_code: d.profile.sacCode, tax_rate: d.currentRate,
    order_count: all.count, item_qty: qty,
    b2cs: fields(sb2c),
    b2b: { gstin_count: new Set(b2b.map(b => b.gstin)).size, ...fields(sb2b) },
    rate_wise: byRate(d.bills).map(r => ({ rate: r.rate, taxable_value: r.taxable, central_tax: r.cgst, state_ut_tax: r.sgst })),
    non_gst_value: all.nonGst,
    complimentary: { count: d.compBills.length, value: round2(d.compBills.reduce((s, b) => s + b.waived, 0)) },
    totals: { taxable_value: all.taxable, central_tax: all.cgst, state_ut_tax: all.sgst, total_tax: all.tax, total_incl_tax: all.total },
    hsn_summary: byRate(d.bills).map(r => ({
      hsn_sc: d.profile.sacCode, desc: 'Restaurant Services', uqc: 'OTH', rate: r.rate, qty: byRate(d.bills).length === 1 ? qty : null,
      taxable: r.taxable, central_tax: r.cgst, state_ut_tax: r.sgst,
    })),
    doc_issued: all.count,
  };
}

function portalJson(d) {
  if (!d.profile.stateKnown) fail(400, 'Choose a valid state under Admin → Restaurant → GST Registration before exporting.');
  const { b2b, b2c } = split(d.bills);
  const all = sumBills(d.bills);
  return {
    gstin: d.profile.gstin, fp: returnPeriod(d.dateTo), gt: all.total, cur_gt: all.total,
    b2b: b2bRows(b2b, d), b2c: [], b2cs: b2csRows(b2c, d.profile.stateCode),
    cdnr: [], cdnur: [], exp: [], at: [], txpd: [], nil: { inv: nilRows(d.bills) },
    hsn: { data: byRate(d.bills).map((r, i) => ({
      num: i + 1, hsn_sc: d.profile.sacCode, desc: 'Restaurant Services', uqc: 'OTH', rt: r.rate, cnt: r.bills,
      txval: r.taxable, iamt: 0, camt: r.cgst, samt: r.sgst, csamt: 0 })) },
    doc_issue: { doc_det: [{ doc_num: 1, docs: documentsIssued(d.bills) }] },
  };
}

module.exports = { preview, portalJson, returnPeriod };
