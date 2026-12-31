'use strict';
/** GSTR-1: outward supplies. B2B = bills with a customer GSTIN, B2CS = everything else (aggregated). */
const { round2 } = require('../../lib/money');
const { fail } = require('../../lib/http');
const { localDMY } = require('../../lib/local-time');
const { sumBills, byRate, invoiceLabel } = require('./bills');
const { itemQuantity } = require('./gst-data');
const credits = require('./credits');

/** MMYYYY of the END of the period (a quarterly filer files under the quarter's last month). */
const returnPeriod = (date) => `${date.slice(5, 7)}${date.slice(0, 4)}`;
const split = (bills) => ({ b2b: bills.filter(b => b.isB2B), b2c: bills.filter(b => !b.isB2B) });

function b2csRows(bills, notes, stateCode) {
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
  // a credit note to a customer without a GSTIN takes its value back out of the same rate (a negative amount)
  for (const n of notes) {
    for (const s of n.slabs.filter(x => x.mode === 'gst')) {
      const key = `${s.rate}|${stateCode}`;
      if (!map[key]) map[key] = { sply_ty: 'INTRA', typ: 'OE', pos: stateCode, rt: s.rate, txval: 0, iamt: 0, camt: 0, samt: 0, csamt: 0 };
      map[key].txval = round2(map[key].txval - s.taxable);
      map[key].camt = round2(map[key].camt - s.cgst);
      map[key].samt = round2(map[key].samt - s.sgst);
    }
  }
  return Object.values(map).sort((a, b) => a.rt - b.rt);
}

/** Credit notes to registered customers (cdnr): one entry per customer GSTIN, each note pointing at its invoice. */
function cdnrRows(notes, d) {
  const byGstin = {};
  for (const n of notes) {
    if (!byGstin[n.customer_gstin]) byGstin[n.customer_gstin] = { ctin: n.customer_gstin, nt: [] };
    byGstin[n.customer_gstin].nt.push({
      ntty: 'C', nt_num: n.label, nt_dt: localDMY(n.created_at, d.offset), inum: invoiceLabel(n.invoice_no), idt: localDMY(n.invoice_at, d.offset),
      val: n.total, pos: d.profile.stateCode, rchrg: 'N', inv_typ: 'R',
      itms: n.slabs.filter(s => s.mode === 'gst').map((s, i) => ({ num: i + 1, itm_det: { rt: s.rate, txval: s.taxable, iamt: 0, camt: s.cgst, samt: s.sgst, csamt: 0 } })),
    });
  }
  return Object.values(byGstin);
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

/**
 * Series of the period: first/last invoice number and how many numbers were cancelled. The deleted-bills log is counted too, so a deleted
 * first or last bill of the period still widens the range; any other gap that the log does not explain is also counted as cancelled.
 */
function documentsIssued(bills, deleted = []) {
  const nums = bills.map(b => b.invoiceNo).filter(n => n != null);
  const gone = deleted.map(r => r.invoiceNo).filter(n => !nums.includes(n));
  const all = [...nums, ...gone];
  if (!all.length) return [];
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const total = hi - lo + 1;
  return [{ num: 1, from: invoiceLabel(lo), to: invoiceLabel(hi), totnum: total, cancel: total - nums.length, net_issue: nums.length }];
}

/** The deleted invoices of the period for the CA: number, the day it was sold, who deleted it and why. */
function cancelledList(deleted, offset) {
  return deleted.map(r => ({ invoice_no: invoiceLabel(r.invoiceNo), sold_on: localDMY(r.at, offset), deleted_on: localDMY(r.deletedAt, offset), deleted_by: r.by || '', reason: r.reason || '' }));
}

/** The credit notes' own series (document type 5): first and last number, all of them issued. */
function creditDocs(notes) {
  if (!notes.length) return [];
  const nums = notes.map(n => n.note_no);
  const lo = Math.min(...nums), hi = Math.max(...nums);
  return [{ num: 1, from: notes.find(n => n.note_no === lo).label, to: notes.find(n => n.note_no === hi).label, totnum: hi - lo + 1, cancel: hi - lo + 1 - nums.length, net_issue: nums.length }];
}

/** Table 8: supplies that carry no GST (liquor ...), split into registered (B2B) and unregistered (B2C) buyers, less what credit notes took back. */
function nilRows(bills, notes) {
  const b2b = round2(bills.filter(b => b.isB2B).reduce((s, b) => s + b.nonGst, 0) - notes.filter(credits.isB2B).reduce((s, n) => s + n.non_gst, 0));
  const b2c = round2(bills.filter(b => !b.isB2B).reduce((s, b) => s + b.nonGst, 0) - notes.filter(n => !credits.isB2B(n)).reduce((s, n) => s + n.non_gst, 0));
  return [
    ...(b2b ? [{ sply_ty: 'INTRB2B', expt_amt: 0, nil_amt: 0, ngsup_amt: b2b }] : []),
    ...(b2c ? [{ sply_ty: 'INTRB2C', expt_amt: 0, nil_amt: 0, ngsup_amt: b2c }] : []),
  ];
}

function preview(d) {
  const { b2b, b2c } = split(d.bills);
  const all = sumBills(d.bills), sb2b = sumBills(b2b), sb2c = sumBills(b2c);
  const credited = credits.sum(d.credits);
  const qty = itemQuantity(d.rows);
  const fields = (s) => ({ invoice_count: s.count, taxable_value: s.taxable, central_tax: s.cgst, state_ut_tax: s.sgst });
  return {
    period: { from: d.dateFrom, to: d.dateTo }, return_period: returnPeriod(d.dateTo),
    gstin: d.profile.gstin, legal_name: d.profile.legalName, state_name: d.profile.stateName,
    state_code: d.profile.stateCode, sac_code: d.profile.sacCode, tax_rate: d.currentRate,
    order_count: all.count, item_qty: qty,
    b2cs: fields(sb2c),
    b2b: { gstin_count: new Set(b2b.map(b => b.gstin)).size, ...fields(sb2b) },
    rate_wise: credits.netRates(byRate(d.bills), d.credits, [['taxable', 'taxable'], ['cgst', 'cgst'], ['sgst', 'sgst']]).map(r => ({ rate: r.rate, taxable_value: r.taxable, central_tax: r.cgst, state_ut_tax: r.sgst })),
    credit_notes: { count: credited.count, taxable_value: credited.taxable, central_tax: credited.cgst, state_ut_tax: credited.sgst, non_gst_value: credited.nonGst, total_incl_tax: credited.total },
    non_gst_value: round2(all.nonGst - credited.nonGst),
    complimentary: { count: d.compBills.length, value: round2(d.compBills.reduce((s, b) => s + b.waived, 0)) },
    totals: { taxable_value: round2(all.taxable - credited.taxable), central_tax: round2(all.cgst - credited.cgst), state_ut_tax: round2(all.sgst - credited.sgst), total_tax: round2(all.tax - credited.tax), total_incl_tax: round2(all.total - credited.total) },
    hsn_summary: credits.netRates(byRate(d.bills), d.credits, [['taxable', 'taxable'], ['cgst', 'cgst'], ['sgst', 'sgst']]).map(r => ({
      hsn_sc: d.profile.sacCode, desc: 'Restaurant Services', uqc: 'OTH', rate: r.rate, qty: byRate(d.bills).length === 1 ? qty : null,
      taxable: r.taxable, central_tax: r.cgst, state_ut_tax: r.sgst,
    })),
    doc_issued: all.count,
    cancelled_invoices: cancelledList(d.deleted || [], d.offset),
  };
}

function portalJson(d) {
  if (!d.profile.stateKnown) fail(400, 'Choose a valid state under Admin → Restaurant → GST Registration before exporting.');
  const { b2b, b2c } = split(d.bills);
  const all = sumBills(d.bills);
  const net = round2(all.total - credits.sum(d.credits).total);
  const rows = credits.netRates(byRate(d.bills), d.credits, [['taxable', 'taxable'], ['cgst', 'cgst'], ['sgst', 'sgst']]);
  return {
    gstin: d.profile.gstin, fp: returnPeriod(d.dateTo), gt: net, cur_gt: net,
    b2b: b2bRows(b2b, d), b2c: [], b2cs: b2csRows(b2c, d.credits.filter(n => !credits.isB2B(n)), d.profile.stateCode),
    cdnr: cdnrRows(d.credits.filter(credits.isB2B), d), cdnur: [], exp: [], at: [], txpd: [], nil: { inv: nilRows(d.bills, d.credits) },
    hsn: { data: rows.map((r, i) => ({
      num: i + 1, hsn_sc: d.profile.sacCode, desc: 'Restaurant Services', uqc: 'OTH', rt: r.rate, cnt: r.bills || 0,
      txval: r.taxable, iamt: 0, camt: r.cgst, samt: r.sgst, csamt: 0 })) },
    doc_issue: { doc_det: [{ doc_num: 1, docs: documentsIssued(d.bills, d.deleted || []) }, ...(d.credits.length ? [{ doc_num: 5, docs: creditDocs(d.credits) }] : [])] },
  };
}

module.exports = { preview, portalJson, returnPeriod };
