'use strict';
const db = require('../../db/tenant');

const byId = (id) => db.prepare('SELECT * FROM print_jobs WHERE id = ?').get(id);

const insert = ({ kind, kitchenId, payload, duplicate = 0, now }) => db.prepare(
  'INSERT INTO print_jobs (kind, kitchen_id, payload, duplicate, created_at) VALUES (?, ?, ?, ?, ?)')
  .run(kind, kitchenId, JSON.stringify(payload), duplicate, now).lastInsertRowid;

/** Waiting for a printer: new, or taken by a screen that never finished (claimed before `staleBefore`). Oldest first. */
const waiting = (kitchenId, staleBefore) => db.prepare(
  "SELECT * FROM print_jobs WHERE kind != 'bill' AND kitchen_id IS ? AND (status = 'pending' OR (status = 'claimed' AND claimed_at < ?)) ORDER BY id").all(kitchenId, staleBefore);

/** Every kitchen's waiting tickets (what a print helper takes), oldest first. */
const waitingAll = (staleBefore) => db.prepare(
  "SELECT * FROM print_jobs WHERE status = 'pending' OR (status = 'claimed' AND claimed_at < ?) ORDER BY id").all(staleBefore);

/** Tickets the waiter should hear about: failed, or still waiting (or taken and never finished) after `staleBefore`; nothing older than `since`. */
const problems = (staleBefore, since) => db.prepare(
  `SELECT * FROM print_jobs WHERE kind != 'bill' AND created_at >= ? AND (status = 'failed'
     OR (status = 'pending' AND created_at < ?) OR (status = 'claimed' AND claimed_at < ?)) ORDER BY id`).all(since, staleBefore, staleBefore);

/** A ticket that failed (or was taken and never finished) and was printed again is no longer a problem. */
const markReprinted = (id, staleBefore) => db.prepare(
  "UPDATE print_jobs SET status = 'reprinted' WHERE id = ? AND (status = 'failed' OR (status = 'claimed' AND claimed_at < ?))").run(id, staleBefore).changes === 1;

const recent = (kitchenId, limit) => db.prepare("SELECT * FROM print_jobs WHERE kind != 'bill' AND kitchen_id IS ? ORDER BY id DESC LIMIT ?").all(kitchenId, limit);

/** @returns true when this call took the job (two screens can never print the same ticket) */
const claim = (id, now, staleBefore) => db.prepare(
  "UPDATE print_jobs SET status = 'claimed', claimed_at = ? WHERE id = ? AND (status = 'pending' OR (status = 'claimed' AND claimed_at < ?))")
  .run(now, id, staleBefore).changes === 1;

const markPrinted = (id, now) => db.prepare("UPDATE print_jobs SET status = 'printed', printed_at = ?, error = NULL WHERE id = ?").run(now, id).changes === 1;
const markFailed = (id, error) => db.prepare("UPDATE print_jobs SET status = 'failed', error = ? WHERE id = ?").run(error, id).changes === 1;

/** Tickets that were printed long ago are not needed any more. */
const purgePrintedBefore = (iso) => db.prepare("DELETE FROM print_jobs WHERE status = 'printed' AND printed_at < ?").run(iso);
const deleteAll = () => db.prepare('DELETE FROM print_jobs').run();

module.exports = { byId, insert, waiting, waitingAll, problems, markReprinted, recent, claim, markPrinted, markFailed, purgePrintedBefore, deleteAll };
