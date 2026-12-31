'use strict';
/** Loads the closed bills of a LOCAL date range together with the GST profile of the restaurant. */
const reports = require('../../repositories/orders/reports.repo');
const orderItems = require('../../repositories/orders/order-items.repo');
const settings = require('../../repositories/catalog/settings.repo');
const { STATE_CODES, DEFAULT_STATE, DEFAULT_STATE_CODE, DEFAULT_SAC } = require('../../config/gst');
const { fail } = require('../../lib/http');
const { dateOrNull } = require('../../lib/input');
const { localToday } = require('../../lib/local-time');
const { groupBills } = require('./bills');
const credits = require('./credits');
const deletedRecords = require('../../repositories/orders/deleted-records.repo');
const { dayRangeUtc } = require('../../lib/local-time');

const MAX_RANGE_DAYS = 400;

function profile() {
  const S = settings.all();
  const stateName = S.state_name || DEFAULT_STATE;
  return {
    gstin: S.gstin || '',
    legalName: S.legal_name || S.restaurant_name || '',
    stateName, stateKnown: !!STATE_CODES[stateName], stateCode: STATE_CODES[stateName] || DEFAULT_STATE_CODE,
    sacCode: S.sac_code || DEFAULT_SAC,
    restaurantName: S.restaurant_name, currency: S.currency_symbol || '₹', taxPercentSetting: S.tax_percent,
  };
}

/** @returns { dateFrom, dateTo, offset, currentRate, profile, rows, bills, compBills, credits, deleted } (credits = the credit notes dated in the period; deleted = invoices deleted that were sold in it) */
function loadRange({ from, to, offset, defaultFrom, withItems = true }) {
  const today = localToday(offset);
  const dateFrom = dateOrNull(from) || defaultFrom || `${today.slice(0, 7)}-01`;
  const dateTo = dateOrNull(to) || today;
  if ((Date.parse(dateTo) - Date.parse(dateFrom)) / 86400000 > MAX_RANGE_DAYS) fail(400, 'Choose a period of at most 13 months.');
  const currentRate = settings.taxPercent();
  const rows = reports.closedBetween(dateFrom, dateTo, offset);
  if (withItems) orderItems.attachTo(rows);
  const every = groupBills(rows, { currentRate, offset });
  // a complimentary bill has no invoice and no tax: it is reported on its own, never in a GST return
  return { dateFrom, dateTo, offset, currentRate, profile: profile(), rows, bills: every.filter(b => !b.complimentary), compBills: every.filter(b => b.complimentary), credits: credits.load(dateFrom, dateTo, offset), deleted: cancelledInvoices(dateFrom, dateTo, offset) };
}

/** Invoices that were issued and then deleted in the period, from the permanent deleted-bills log (so the first and last number of a period are counted too). */
function cancelledInvoices(from, to, offset) {
  const { lo, hi } = dayRangeUtc(from, to, offset);
  return deletedRecords.invoicedBetween(lo, hi).map(r => ({ invoiceNo: r.invoice_no, at: r.visit_at, deletedAt: r.deleted_at, by: r.deleted_by, reason: r.reason }));
}

const itemQuantity = (rows) => orderItems.totalQuantity(rows.map(r => r.id));

module.exports = { loadRange, itemQuantity, profile };
