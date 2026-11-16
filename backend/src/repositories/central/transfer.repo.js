'use strict';
/** Raw copies of the central tables that make up a root export/import. Columns come from the live schema, so later migrations need no change here. */
const central = require('../../db/central');

const TABLES = new Set(['subscriptions', 'feature_switches', 'owners', 'restaurants', 'tickets', 'root_audit']);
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

const allSubscriptions = () => central.prepare('SELECT * FROM subscriptions ORDER BY rowid').all();
const allSwitches = () => central.prepare('SELECT * FROM feature_switches').all();
/** Restaurant owners only: root accounts are created on the server and never travel in a file. */
const allOwners = () => central.prepare("SELECT * FROM owners WHERE role = 'owner'").all();
const allRestaurants = () => central.prepare('SELECT * FROM restaurants ORDER BY created_at').all();
const allTickets = () => central.prepare('SELECT * FROM tickets ORDER BY id').all();
const allAudit = () => central.prepare('SELECT * FROM root_audit ORDER BY id').all();

module.exports = { insertIgnore, allSubscriptions, allSwitches, allOwners, allRestaurants, allTickets, allAudit };
