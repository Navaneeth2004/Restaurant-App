'use strict';
/** Imports a root export. Additive and repeatable: anything that already exists is skipped, nothing is overwritten. */
const fs = require('fs');
const path = require('path');
const AdmZip = require('adm-zip');
const cfg = require('../../config/env');
const { fail } = require('../../lib/http');
const { isRestaurantId } = require('../../lib/ids');
const { decryptBuffer } = require('../../lib/pos-crypto');
const owners = require('../../repositories/central/owners.repo');
const restaurants = require('../../repositories/central/restaurants.repo');
const transfer = require('../../repositories/central/transfer.repo');
const catalog = require('../features/catalog');
const { tidyRestoredData } = require('../backup/tidy');
const { FORMAT, VERSION } = require('./export-archive');
const tenant = require('./import-tenant');

const MAX_ENTRIES = 50000;
const counter = () => ({ added: 0, skipped: 0 });

function openZip(buffer) {
  let zip;
  try { zip = new AdmZip(buffer); } catch (_) { return fail(400, 'That is not a valid export file.'); }
  if (zip.getEntries().length > MAX_ENTRIES) fail(400, 'The export has too many files.');
  return zip;
}

function readJson(zip, name, fallback) {
  const entry = zip.getEntry(name);
  if (!entry) return fallback;
  try { return JSON.parse(entry.getData().toString('utf8')); } catch (_) { return fail(400, `${name} is not valid.`); }
}

const rowsOf = (zip, name) => { const v = readJson(zip, name, []); return Array.isArray(v) ? v.filter(r => r && typeof r === 'object') : []; };

function copyRows(table, list, count) {
  for (const row of list) { if (transfer.insertIgnore(table, row)) count.added++; else count.skipped++; }
}

/** An owner who already exists (same id, or same phone) is reused; the map says which id each restaurant should point at. */
function importOwners(list, count) {
  const idMap = new Map();
  for (const row of list) {
    const mine = owners.byId(row.id) || (typeof row.phone === 'string' ? owners.byPhone(row.phone) : null);
    if (mine) { idMap.set(row.id, mine.id); count.skipped++; continue; }
    transfer.insertIgnore('owners', { ...row, role: 'owner' });
    idMap.set(row.id, row.id);
    count.added++;
  }
  return idMap;
}

async function importRestaurant(zip, row, idMap, result) {
  const id = row.id;
  const data = zip.getEntry(`tenants/${id}.db`);
  if (data) {
    const problem = tenant.installDatabase(id, data.getData());
    if (problem) throw new Error(problem);
  } else {
    result.new_admin_pins.push({ restaurant: row.name, admin_pin: await tenant.createFresh(id, row.name) });
  }
  transfer.insertIgnore('restaurants', { ...row, owner_id: idMap.get(row.owner_id), db_file: `${id}.db` });
  if (data) { tenant.installPhotos(id, zip); tidyRestoredData(id); result.restaurants.data_restored++; }
  result.restaurants.added++;
}

function importTickets(zip, count) {
  const list = rowsOf(zip, 'tickets.json');
  copyRows('tickets', list, count);
  for (const t of list) {
    const entry = typeof t.screenshot_file === 'string' ? zip.getEntry(`tickets/${path.basename(t.screenshot_file)}`) : null;
    if (!entry) continue;
    fs.mkdirSync(cfg.TICKETS_DIR, { recursive: true });
    fs.writeFileSync(path.join(cfg.TICKETS_DIR, path.basename(t.screenshot_file)), entry.getData());
  }
}

/** @returns { subscriptions, switches, owners, restaurants, tickets, audit, new_admin_pins, errors } */
async function runImport(buffer, passphrase) {
  const zip = openZip(await decryptBuffer(buffer, passphrase));
  const manifest = readJson(zip, 'manifest.json', null);
  if (!manifest || manifest.format !== FORMAT || manifest.version !== VERSION) fail(400, 'That is not a POS export file (or it is from a newer version).');

  const result = {
    subscriptions: counter(), switches: counter(), owners: counter(), restaurants: { ...counter(), data_restored: 0 },
    tickets: counter(), audit: counter(), new_admin_pins: [], errors: [],
  };
  copyRows('subscriptions', rowsOf(zip, 'subscriptions.json'), result.subscriptions);
  copyRows('feature_switches', rowsOf(zip, 'switches.json'), result.switches);
  const idMap = importOwners(rowsOf(zip, 'owners.json'), result.owners);

  for (const row of rowsOf(zip, 'restaurants.json')) {
    if (!isRestaurantId(row.id) || typeof row.name !== 'string' || !idMap.has(row.owner_id)) { result.errors.push(`Skipped a restaurant with missing data (${row.name || row.id}).`); continue; }
    if (restaurants.byId(row.id)) { result.restaurants.skipped++; continue; }
    try { await importRestaurant(zip, row, idMap, result); }
    catch (e) {
      restaurants.deleteCentral(row.id);
      tenant.removeInstalled(row.id);
      result.errors.push(`${row.name}: ${e.message}`);
    }
  }
  importTickets(zip, result.tickets);
  copyRows('root_audit', rowsOf(zip, 'audit.json'), result.audit);
  catalog.clear();
  return result;
}

module.exports = { runImport };
