'use strict';
/**
 * Customer bills for the print helper. The browser sends what the bill screen shows (the style and the figures, as data);
 * the helper opens the app's own bill page for it, so the paper looks exactly like the screen. The bill is stored as a print job
 * of kind 'bill' (never shown on kitchen screens) until the helper prints it.
 */
const bus = require('../../realtime/bus');
const ctx = require('../../db/context');
const { fail } = require('../../lib/http');
const jobs = require('../../repositories/orders/print-jobs.repo');
const helper = require('./helper');

const MAX_BYTES = 250 * 1024;
const PAPERS = ['58mm', '80mm'];
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** @param body { paper, spec, data, classic } as built by the bill screen */
function create(body) {
  const b = body || {};
  if (!isObject(b) || !PAPERS.includes(b.paper)) fail(400, 'Choose the paper width of the bill printer.');
  if (!isObject(b.data) && !isObject(b.classic)) fail(400, 'There is no bill to print.');
  const copy = Number.isInteger(b.copy) && b.copy > 1 && b.copy < 1000 ? b.copy : null;   // a closed bill printed again: the paper says DUPLICATE
  const payload = { paper: b.paper, spec: isObject(b.spec) ? b.spec : null, data: isObject(b.data) ? b.data : null, classic: isObject(b.classic) ? b.classic : null, copy };
  if (Buffer.byteLength(JSON.stringify(payload)) > MAX_BYTES) fail(413, 'This bill is too large to print.');
  const restaurantId = ctx.restaurantId();
  if (helper.onlineCount(restaurantId, 'bill') === 0) fail(409, 'No bill printer is connected.', { code: 'no_bill_printer' });
  const id = jobs.insert({ kind: 'bill', kitchenId: null, payload, now: new Date().toISOString() });
  bus.emit(restaurantId, 'print_job', { id, kitchenId: null });
  return { id };
}

const status = (id) => {
  const row = jobs.byId(id);
  if (!row || row.kind !== 'bill') fail(404, 'Bill not found');
  return { id: row.id, status: row.status, error: row.error };
};

/** What the helper's page needs to draw the bill. */
function payloadFor(id) {
  const row = jobs.byId(id);
  if (!row || row.kind !== 'bill') fail(404, 'Bill not found');
  return JSON.parse(row.payload);
}

module.exports = { create, status, payloadFor, PAPERS };
