'use strict';
/** What a kitchen screen does with tickets: look for waiting ones, take one, report it printed or failed, print one again. */
const bus = require('../../realtime/bus');
const ctx = require('../../db/context');
const { fail } = require('../../lib/http');
const jobs = require('../../repositories/orders/print-jobs.repo');

const STALE_MS = 60000;
const RECENT = 20;

const shape = (row) => ({
  id: row.id, kind: row.kind, kitchen_id: row.kitchen_id, status: row.status, duplicate: row.duplicate === 1,
  error: row.error, created_at: row.created_at, printed_at: row.printed_at, ticket: JSON.parse(row.payload),
});
const staleIso = () => new Date(Date.now() - STALE_MS).toISOString();

/** @param kitchenId the screen's kitchen, or null for the only (or no) kitchen */
const list = (kitchenId) => ({ waiting: jobs.waiting(kitchenId, staleIso()).map(shape), recent: jobs.recent(kitchenId, RECENT).map(shape) });

function claim(id) {
  const row = jobs.byId(id);
  if (!row) fail(404, 'Ticket not found');
  if (!jobs.claim(id, new Date().toISOString(), staleIso())) fail(409, 'Another screen is printing this ticket.');
  return shape(jobs.byId(id));
}

function printed(id) {
  if (!jobs.markPrinted(id, new Date().toISOString())) fail(404, 'Ticket not found');
}

function failed(id, error) {
  if (!jobs.markFailed(id, String(error || 'Printing failed').slice(0, 200))) fail(404, 'Ticket not found');
}

/** A new copy of a ticket, marked DUPLICATE on paper. */
function reprint(id) {
  const row = jobs.byId(id);
  if (!row) fail(404, 'Ticket not found');
  const newId = jobs.insert({ kind: row.kind, kitchenId: row.kitchen_id, payload: JSON.parse(row.payload), duplicate: 1, now: new Date().toISOString() });
  bus.emit(ctx.restaurantId(), 'print_job', { id: newId, kitchenId: row.kitchen_id });
  return shape(jobs.byId(newId));
}

module.exports = { list, claim, printed, failed, reprint };
