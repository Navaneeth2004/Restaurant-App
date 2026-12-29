'use strict';
const central = require('../../db/central');

const WITH_OWNER = 'SELECT r.*, o.phone AS owner_phone FROM restaurants r JOIN owners o ON o.id = r.owner_id';
const UPDATABLE = new Set(['name', 'plan', 'trial_ends_at', 'notes', 'limits_json', 'meta_json', 'feature_overrides_json']);

const byId = (id) => central.prepare('SELECT * FROM restaurants WHERE id = ?').get(id);
const withOwner = (id) => central.prepare(`${WITH_OWNER} WHERE r.id = ?`).get(id);
const listWithOwner = () => central.prepare(`${WITH_OWNER} ORDER BY r.created_at DESC`).all();
const listForCli = () => central.prepare(`
  SELECT r.id, r.name, r.status, r.plan, r.created_at, o.phone,
         (SELECT COUNT(*) FROM devices d WHERE d.restaurant_id = r.id AND d.revoked_at IS NULL) AS devices
  FROM restaurants r JOIN owners o ON o.id = r.owner_id ORDER BY r.created_at`).all();
const activeForOwner = (ownerId) =>
  central.prepare("SELECT id, name FROM restaurants WHERE owner_id = ? AND status = 'active' ORDER BY created_at").all(ownerId);
/** Everything the daily closing report needs to know about each restaurant that is open for business. */
const reportTargets = () => central.prepare(`
  SELECT r.id, r.name, r.status, r.plan, r.trial_ends_at, r.suspended_reason, r.feature_overrides_json, o.email AS owner_email
  FROM restaurants r JOIN owners o ON o.id = r.owner_id WHERE r.status = 'active'`).all();
const accessRow = (id) => central.prepare(`
  SELECT id, owner_id, name, status, plan, trial_ends_at, limits_json, meta_json, feature_overrides_json, suspended_reason
  FROM restaurants WHERE id = ?`).get(id);
const planRow = (id) => central.prepare('SELECT plan, limits_json FROM restaurants WHERE id = ?').get(id);

/** `status` is 'pending' for a sign-up whose owner has not verified the email yet. */
const insert = (r) => central.prepare(`
  INSERT INTO restaurants (id, owner_id, name, db_file, status, plan, trial_ends_at, notes, created_at, updated_at)
  VALUES (?,?,?,?,?,?,?,?,?,?)`)
  .run(r.id, r.ownerId, r.name, r.dbFile, r.status || 'active', r.plan || 'trial', r.trialEndsAt || null, r.notes || null, r.now, r.now);

/** Dynamic update limited to a whitelist of columns. */
function update(id, fields, now) {
  const cols = Object.keys(fields).filter(c => UPDATABLE.has(c));
  if (!cols.length) return 0;
  const sets = cols.map(c => `${c} = ?`).concat('updated_at = ?').join(', ');
  return central.prepare(`UPDATE restaurants SET ${sets} WHERE id = ?`).run(...cols.map(c => fields[c]), now, id).changes;
}

const suspend = (id, reason, now) =>
  central.prepare("UPDATE restaurants SET status = 'suspended', suspended_reason = ?, suspended_at = ?, updated_at = ? WHERE id = ?")
    .run(reason, now, now, id).changes;
/** Also reopens a CLOSED account. */
const activate = (id, now) =>
  central.prepare("UPDATE restaurants SET status = 'active', suspended_reason = NULL, suspended_at = NULL, closed_at = NULL, updated_at = ? WHERE id = ?")
    .run(now, id).changes;
/** The owner closed the account: blocked like a suspension, data kept until root purges it. */
const close = (id, now) =>
  central.prepare("UPDATE restaurants SET status = 'closed', closed_at = ?, updated_at = ? WHERE id = ?").run(now, now, id).changes;
/** The owner verified the email: their waiting restaurants open. */
const activatePending = (ownerId, now) =>
  central.prepare("UPDATE restaurants SET status = 'active', updated_at = ? WHERE owner_id = ? AND status = 'pending'").run(now, ownerId).changes;

/** Removes the restaurant's central rows (devices, pairing codes, notifications, the restaurant). Tickets are kept as history. */
const deleteCentral = (id) => central.transaction(() => {
  central.prepare('DELETE FROM pairing_codes WHERE restaurant_id = ?').run(id);
  central.prepare('DELETE FROM devices WHERE restaurant_id = ?').run(id);
  central.prepare('DELETE FROM announcement_reads WHERE restaurant_id = ?').run(id);
  central.prepare('DELETE FROM poll_votes WHERE restaurant_id = ?').run(id);
  central.prepare('DELETE FROM announcement_targets WHERE target = ?').run(`rest:${id}`);
  central.prepare('DELETE FROM announcements WHERE automatic = 1 AND id NOT IN (SELECT announcement_id FROM announcement_targets)').run();
  central.prepare('DELETE FROM restaurants WHERE id = ?').run(id);
})();

/** Atomically creates the owner (if new) and the restaurant. */
const createWithOwner = ({ owner, restaurant }) => central.transaction(() => {
  if (owner) {
    central.prepare('INSERT INTO owners (id, phone, email, email_verified_at, password_hash, role, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)')
      .run(owner.id, owner.phone, owner.email || null, owner.verified ? restaurant.now : null, owner.passwordHash, 'owner', restaurant.now, restaurant.now);
  }
  insert(restaurant);
})();

const countByStatus = () => central.prepare('SELECT status, COUNT(*) AS n FROM restaurants GROUP BY status').all();
/** Active restaurants whose "Plan ends" date (any plan) is before `iso`. */
const trialEndingBefore = (iso) => central.prepare(`
  SELECT id, name, trial_ends_at FROM restaurants
  WHERE status = 'active' AND trial_ends_at IS NOT NULL AND trial_ends_at < ?
  ORDER BY trial_ends_at LIMIT 10`).all(iso);
const recentlyActive = () => central.prepare(`
  SELECT r.id, r.name, MAX(d.last_seen_at) AS last_seen
  FROM restaurants r LEFT JOIN devices d ON d.restaurant_id = r.id AND d.revoked_at IS NULL
  GROUP BY r.id ORDER BY last_seen DESC LIMIT 8`).all();
const countAll = () => central.prepare('SELECT COUNT(*) AS c FROM restaurants').get().c;
const idsAndFiles = () => central.prepare('SELECT id FROM restaurants').all();
const idsOnPlan = (slug) => central.prepare('SELECT id FROM restaurants WHERE plan = ?').all(slug).map(r => r.id);

module.exports = {
  byId, withOwner, listWithOwner, listForCli, activeForOwner, accessRow, planRow, insert, update, suspend, activate, close, activatePending,
  deleteCentral, createWithOwner, countByStatus, trialEndingBefore, recentlyActive, countAll, idsAndFiles, idsOnPlan, reportTargets,
};
