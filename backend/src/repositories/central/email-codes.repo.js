'use strict';
const central = require('../../db/central');

const insert = (c) => central.prepare(
  'INSERT INTO email_codes (id, email, purpose, code_hash, created_at, expires_at) VALUES (?,?,?,?,?,?)')
  .run(c.id, c.email, c.purpose, c.hash, c.now, c.expiresAt);
/** A new code replaces every older unused one for the same address and purpose. */
const clearOpen = (email, purpose) => central.prepare('DELETE FROM email_codes WHERE email = ? AND purpose = ? AND consumed_at IS NULL').run(email, purpose);
const open = (email, purpose) => central.prepare(
  'SELECT * FROM email_codes WHERE email = ? AND purpose = ? AND consumed_at IS NULL ORDER BY created_at DESC LIMIT 1').get(email, purpose);
const lastCreated = (email, purpose) => (central.prepare(
  'SELECT created_at FROM email_codes WHERE email = ? AND purpose = ? ORDER BY created_at DESC LIMIT 1').get(email, purpose) || {}).created_at || null;
const bump = (id) => central.prepare('UPDATE email_codes SET attempts = attempts + 1 WHERE id = ?').run(id);
const consume = (id, now) => central.prepare('UPDATE email_codes SET consumed_at = ? WHERE id = ?').run(now, id);
const purge = (before) => central.prepare('DELETE FROM email_codes WHERE expires_at < ?').run(before);

module.exports = { insert, clearOpen, open, lastCreated, bump, consume, purge };
