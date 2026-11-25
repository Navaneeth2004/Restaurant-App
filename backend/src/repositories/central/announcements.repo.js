'use strict';
/** Notifications (central database): announcements, who they are for, read marks and poll votes. */
const central = require('../../db/central');

// Visible to a restaurant: sent to everyone, to its subscription, or to it by name.
const VISIBLE = "a.id IN (SELECT announcement_id FROM announcement_targets WHERE target IN ('all', ?, ?))";
const scope = (rid, plan) => [`plan:${plan}`, `rest:${rid}`];

/** @returns the new id, or null when this dedupe key already exists */
function insert(a) {
  const run = central.prepare(`
    INSERT OR IGNORE INTO announcements (kind, title, body, options_json, popup, automatic, dedupe_key, created_at)
    VALUES (?,?,?,?,?,?,?,?)`)
    .run(a.kind, a.title, a.body, a.options ? JSON.stringify(a.options) : null, a.popup ? 1 : 0, a.automatic ? 1 : 0, a.key || null, a.now);
  return run.changes ? Number(run.lastInsertRowid) : null;
}

function addTargets(id, targets) {
  const stmt = central.prepare('INSERT OR IGNORE INTO announcement_targets (announcement_id, target) VALUES (?, ?)');
  central.transaction(() => targets.forEach((t) => stmt.run(id, t)))();
}

const byId = (id) => central.prepare('SELECT * FROM announcements WHERE id = ?').get(id);
const targetsOf = (id) => central.prepare('SELECT target FROM announcement_targets WHERE announcement_id = ?').all(id).map(r => r.target);
const listManual = () => central.prepare('SELECT * FROM announcements WHERE automatic = 0 ORDER BY id DESC LIMIT 200').all();
const closePoll = (id, now) =>
  central.prepare("UPDATE announcements SET poll_closed_at = ? WHERE id = ? AND kind = 'poll' AND poll_closed_at IS NULL").run(now, id);

/** The newest notifications a restaurant may see, with `is_read` (0/1) for that restaurant. */
const forRestaurant = (rid, plan) => central.prepare(`
  SELECT a.*, EXISTS(SELECT 1 FROM announcement_reads r WHERE r.announcement_id = a.id AND r.restaurant_id = ?) AS is_read
  FROM announcements a WHERE ${VISIBLE} ORDER BY a.id DESC LIMIT 100`).all(rid, ...scope(rid, plan));
const visible = (id, rid, plan) => central.prepare(`SELECT a.* FROM announcements a WHERE a.id = ? AND ${VISIBLE}`).get(id, ...scope(rid, plan));

function markRead(rid, ids, now) {
  const stmt = central.prepare('INSERT OR IGNORE INTO announcement_reads (announcement_id, restaurant_id, read_at) VALUES (?, ?, ?)');
  central.transaction(() => ids.forEach((id) => stmt.run(id, rid, now)))();
}
const readCount = (id) => central.prepare('SELECT COUNT(*) AS n FROM announcement_reads WHERE announcement_id = ?').get(id).n;

const saveVote = (id, rid, option, by, now) => central.prepare(
  'INSERT OR REPLACE INTO poll_votes (announcement_id, restaurant_id, option_index, voted_by, updated_at) VALUES (?,?,?,?,?)').run(id, rid, option, by, now);
const votesOf = (rid) => central.prepare('SELECT announcement_id, option_index FROM poll_votes WHERE restaurant_id = ?').all(rid);
const tally = (id) => central.prepare('SELECT option_index, COUNT(*) AS n FROM poll_votes WHERE announcement_id = ? GROUP BY option_index').all(id);
const voters = (id) => central.prepare(`
  SELECT v.option_index, v.voted_by, v.updated_at, r.name AS restaurant
  FROM poll_votes v LEFT JOIN restaurants r ON r.id = v.restaurant_id WHERE v.announcement_id = ? ORDER BY v.updated_at`).all(id);

module.exports = {
  insert, addTargets, byId, targetsOf, listManual, closePoll, forRestaurant, visible, markRead, readCount, saveVote, votesOf, tally, voters,
};
