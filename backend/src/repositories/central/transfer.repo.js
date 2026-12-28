'use strict';
/** Raw copies of the central tables that make up a root export/import. Columns come from the live schema, so later migrations need no change here. */
const central = require('../../db/central');

const TABLES = new Set(['subscriptions', 'feature_switches', 'owners', 'restaurants', 'tickets', 'root_audit', 'bill_styles', 'bill_style_rules']);
/** The column(s) INSERT OR IGNORE collides on, per table. */
const KEYS = {
  subscriptions: ['slug'], feature_switches: ['feature'], owners: ['id'], restaurants: ['id'], tickets: ['id'], root_audit: ['id'],
  bill_styles: ['slug'], bill_style_rules: ['style', 'target'],
};
const columnsOf = (table) => central.prepare(`PRAGMA table_info("${table}")`).all().map(r => r.name);
const simple = (v) => v === null || typeof v === 'string' || typeof v === 'number';

/** INSERT OR IGNORE of the row's known columns. @returns 1 when inserted, 0 when the row already existed */
function insertIgnore(table, row) {
  if (!TABLES.has(table)) throw new Error(`Not an exportable table: ${table}`);
  const cols = columnsOf(table).filter(c => c in row && simple(row[c]));
  if (!cols.length) return 0;
  const names = cols.map(c => `"${c}"`).join(',');
  return central.prepare(`INSERT OR IGNORE INTO "${table}" (${names}) VALUES (${cols.map(() => '?').join(',')})`).run(...cols.map(c => row[c])).changes;
}

/** How many of these rows already exist here (same key), i.e. how many INSERT OR IGNORE would skip. Writes nothing. */
function countExisting(table, rows) {
  if (!TABLES.has(table)) throw new Error(`Not an exportable table: ${table}`);
  const keys = KEYS[table];
  const stmt = central.prepare(`SELECT 1 FROM "${table}" WHERE ${keys.map(k => `"${k}" = ?`).join(' AND ')}`);
  return rows.filter(r => keys.every(k => r[k] !== null && simple(r[k])) && stmt.get(...keys.map(k => r[k]))).length;
}

/** The existing account an exported owner row stands for: same id, same email, or same phone. */
function existingOwner(row) {
  const byId = central.prepare('SELECT * FROM owners WHERE id = ?');
  const byEmail = central.prepare('SELECT * FROM owners WHERE email = ?');
  const byPhone = central.prepare('SELECT * FROM owners WHERE phone = ?');
  return (typeof row.id === 'string' && byId.get(row.id))
    || (typeof row.email === 'string' && byEmail.get(row.email))
    || (typeof row.phone === 'string' && byPhone.get(row.phone)) || null;
}

/** Bill design pictures keep their WebP bytes in a BLOB, so they travel as files and are copied here, not through insertIgnore. */
const allBillAssets = () => central.prepare('SELECT id, data, created_at FROM bill_assets ORDER BY created_at, id').all();
const hasBillAsset = (id) => !!central.prepare('SELECT 1 FROM bill_assets WHERE id = ?').get(id);
const insertBillAsset = (id, data, createdAt) =>
  central.prepare('INSERT OR IGNORE INTO bill_assets (id, data, created_at) VALUES (?,?,?)').run(id, data, createdAt).changes;

const allSubscriptions = () => central.prepare('SELECT * FROM subscriptions ORDER BY rowid').all();
const allSwitches = () => central.prepare('SELECT * FROM feature_switches').all();
/** Restaurant owners only: root accounts are created on the server and never travel in a file. */
const allOwners = () => central.prepare("SELECT * FROM owners WHERE role = 'owner'").all();
const allRestaurants = () => central.prepare('SELECT * FROM restaurants ORDER BY created_at').all();
const allTickets = () => central.prepare('SELECT * FROM tickets ORDER BY id').all();
const allAudit = () => central.prepare('SELECT * FROM root_audit ORDER BY id').all();
const allBillStyles = () => central.prepare('SELECT * FROM bill_styles ORDER BY created_at, slug').all();
const allBillStyleRules = () => central.prepare('SELECT * FROM bill_style_rules ORDER BY style, target').all();

module.exports = {
  insertIgnore, countExisting, existingOwner, allSubscriptions, allSwitches, allOwners, allRestaurants, allTickets, allAudit,
  allBillStyles, allBillStyleRules, allBillAssets, hasBillAsset, insertBillAsset,
};
