'use strict';
const central = require('../../db/central');

const LIKE = "LIKE ? ESCAPE '\\'";

const insert = (a) => central.prepare(
  'INSERT INTO root_audit (at, owner_id, owner_phone, owner_email, action, target, detail, ip) VALUES (?,?,?,?,?,?,?,?)')
  .run(a.at, a.ownerId, a.ownerPhone, a.ownerEmail, a.action, a.target, a.detail, a.ip);

/** The WHERE part shared by the list and its count. `source` 'app' = restaurant activity (actions "app.*"), 'root' = root console, '' = both. */
function filtersOf({ source, q }) {
  const where = [], vals = [];
  if (source === 'app') where.push("action LIKE 'app.%'");
  if (source === 'root') where.push("action NOT LIKE 'app.%'");
  if (q) {
    const like = `%${q.replace(/[\\%_]/g, '\\$&')}%`;
    where.push(`(action ${LIKE} OR target ${LIKE} OR detail ${LIKE} OR owner_phone ${LIKE} OR owner_email ${LIKE} OR ip ${LIKE})`);
    vals.push(like, like, like, like, like, like);
  }
  return { clause: where.length ? `WHERE ${where.join(' AND ')}` : '', vals };
}

/** Newest first. */
function list({ limit, offset, q, source }) {
  const f = filtersOf({ q, source });
  return central.prepare(`SELECT * FROM root_audit ${f.clause} ORDER BY id DESC LIMIT ? OFFSET ?`).all(...f.vals, limit, offset);
}

/** How many entries match (for the page numbers). */
function count({ q, source }) {
  const f = filtersOf({ q, source });
  return central.prepare(`SELECT COUNT(*) AS n FROM root_audit ${f.clause}`).get(...f.vals).n;
}

/** Removes entries older than the given ISO time. @returns how many */
const deleteBefore = (iso) => central.prepare('DELETE FROM root_audit WHERE at < ?').run(iso).changes;

module.exports = { insert, list, count, deleteBefore };
