'use strict';
/** What a kitchen screen does with tickets: look for waiting ones, take one, report it printed or failed, print one again. */
const bus = require('../../realtime/bus');
const ctx = require('../../db/context');
const { fail } = require('../../lib/http');
const jobs = require('../../repositories/orders/print-jobs.repo');

const STALE_MS = 60000;
const RECENT = 20;
const PROBLEM_WINDOW_MS = 12 * 3600000;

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

/** Tickets the waiter should know about: they failed to print, or nobody has printed them for over a minute. */
const problems = () => jobs.problems(staleIso(), new Date(Date.now() - PROBLEM_WINDOW_MS).toISOString()).map(shape);

/**
 * A new copy of a ticket, marked DUPLICATE on paper. A ticket no printer has taken yet printed nothing, so there is nothing
 * to duplicate: it stays as it is and the printers are told again (a second copy would only print twice once one connects).
 */
function reprint(id) {
  const row = jobs.byId(id);
  if (!row) fail(404, 'Ticket not found');
  if (row.status === 'pending') {
    bus.emit(ctx.restaurantId(), 'print_job', { id: row.id, kitchenId: row.kitchen_id });
    return shape(row);
  }
  jobs.markReprinted(id, staleIso());
  const newId = jobs.insert({ kind: row.kind, kitchenId: row.kitchen_id, payload: JSON.parse(row.payload), duplicate: 1, now: new Date().toISOString() });
  bus.emit(ctx.restaurantId(), 'print_job', { id: newId, kitchenId: row.kitchen_id });
  return shape(jobs.byId(newId));
}

module.exports = { list, problems, claim, printed, failed, reprint, shapeRow: shape };
