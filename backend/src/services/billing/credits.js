'use strict';
/** Credit notes inside the GST returns: they reduce what was supplied in the period they are DATED in (not the period of the invoice). */
const { round2 } = require('../../lib/money');
const { dayRangeUtc } = require('../../lib/local-time');
const notes = require('../../repositories/orders/credit-notes.repo');
const { present } = require('../credit-notes');

/** The credit notes dated in the local date range, with their lines and slabs. */
const load = (from, to, offset) => { const { lo, hi } = dayRangeUtc(from, to, offset); return notes.between(lo, hi).map(present); };

const isB2B = (n) => !!n.customer_gstin;

/** Money totals of a list of notes. */
function sum(list) {
  const s = { count: list.length, taxable: 0, nonGst: 0, cgst: 0, sgst: 0, tax: 0, total: 0 };
  for (const n of list) { s.taxable += n.taxable; s.nonGst += n.non_gst; s.cgst += n.cgst; s.sgst += n.sgst; s.tax += n.tax; s.total += n.total; }
  for (const k of ['taxable', 'nonGst', 'cgst', 'sgst', 'tax', 'total']) s[k] = round2(s[k]);
  return s;
}

/** Credited taxable value and tax per GST rate: Map(rate -> { taxable, cgst, sgst, tax }). */
function byRate(list) {
  const map = new Map();
  for (const n of list) {
    for (const s of n.slabs.filter(x => x.mode === 'gst')) {
      const r = map.get(s.rate) || { taxable: 0, cgst: 0, sgst: 0, tax: 0 };
      r.taxable = round2(r.taxable + s.taxable); r.cgst = round2(r.cgst + s.cgst); r.sgst = round2(r.sgst + s.sgst); r.tax = round2(r.tax + s.tax);
      map.set(s.rate, r);
    }
  }
  return map;
}

/** The gross rate-wise rows of the bills, less what the credit notes took back. rows: [{ rate, ...money }] */
function netRates(rows, list, fields) {
  const credited = byRate(list);
  const out = rows.map(r => { const c = credited.get(r.rate); return c ? { ...r, ...Object.fromEntries(fields.map(([to, from]) => [to, round2(r[to] - c[from])])) } : r; });
  for (const [rate, c] of credited) if (!rows.some(r => r.rate === rate)) out.push({ rate, ...Object.fromEntries(fields.map(([to, from]) => [to, round2(-c[from])])) });
  return out.sort((a, b) => a.rate - b.rate);
}

module.exports = { load, isB2B, sum, byRate, netRates };
