'use strict';
const central = require('../../db/central');

const byPhone = (phone) => central.prepare('SELECT * FROM owners WHERE phone = ?').get(phone);
/** First account found among the phone's stored variants (see lib/phone.js). */
const byPhones = (phones) => { for (const p of phones) { const r = byPhone(p); if (r) return r; } return null; };
const byEmail = (email) => central.prepare('SELECT * FROM owners WHERE email = ?').get(email);
const byId = (id) => central.prepare('SELECT * FROM owners WHERE id = ?').get(id);
const activeOwnerByEmail = (email) => central.prepare("SELECT * FROM owners WHERE email = ? AND role = 'owner' AND disabled = 0").get(email) || null;
const activeRootByEmail = (email) => central.prepare("SELECT * FROM owners WHERE email = ? AND role = 'root' AND disabled = 0").get(email) || null;

const insert = ({ id, phone, email = null, emailVerifiedAt = null, passwordHash, role = 'owner', now }) =>
  central.prepare('INSERT INTO owners (id, phone, email, email_verified_at, password_hash, role, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)')
    .run(id, phone, email, emailVerifiedAt, passwordHash, role, now, now);

const setPassword = (id, hash, now) =>
  central.prepare('UPDATE owners SET password_hash = ?, updated_at = ? WHERE id = ?').run(hash, now, id);
const reviveRoot = (id, hash, now) =>
  central.prepare('UPDATE owners SET password_hash = ?, disabled = 0, email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?').run(hash, now, now, id);
const markVerified = (id, now) =>
  central.prepare('UPDATE owners SET email_verified_at = COALESCE(email_verified_at, ?), updated_at = ? WHERE id = ?').run(now, now, id);
const setDisabled = (id, disabled) =>
  central.prepare('UPDATE owners SET disabled = ? WHERE id = ?').run(disabled ? 1 : 0, id).changes;
/** Undoes a sign-up whose code email could not be sent: only an unverified owner without any restaurant. */
const removeUnverified = (id) => central.prepare(`
  DELETE FROM owners WHERE id = ? AND role = 'owner' AND email_verified_at IS NULL
    AND NOT EXISTS (SELECT 1 FROM restaurants WHERE owner_id = ?)`).run(id, id).changes;

const countOwners = () => central.prepare("SELECT COUNT(*) AS n FROM owners WHERE role = 'owner'").get().n;
const countAll = () => central.prepare('SELECT COUNT(*) AS c FROM owners').get().c;
const listRoots = () => central.prepare("SELECT email, phone, disabled, created_at FROM owners WHERE role = 'root'").all();
const removeRoot = (email) => central.prepare("DELETE FROM owners WHERE email = ? AND role = 'root'").run(email).changes;
const contact = (id) => central.prepare('SELECT id, phone, email, email_verified_at, disabled, created_at FROM owners WHERE id = ?').get(id);

module.exports = {
  byPhone, byPhones, byEmail, byId, activeOwnerByEmail, activeRootByEmail, insert, setPassword, reviveRoot, markVerified,
  setDisabled, removeUnverified, countOwners, countAll, listRoots, removeRoot, contact,
};
