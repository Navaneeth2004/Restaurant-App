'use strict';
/** What an import WOULD do, without writing anything: the same keys the import skips on, counted. */
const { isRestaurantId } = require('../../lib/ids');
const owners = require('../../repositories/central/owners.repo');
const restaurants = require('../../repositories/central/restaurants.repo');
const transfer = require('../../repositories/central/transfer.repo');
const { openExport, rowsOf } = require('./import-zip');

const count = (inFile, skip) => ({ in_file: inFile, add: inFile - skip, skip });
const byTable = (table, rows) => count(rows.length, transfer.countExisting(table, rows));

/** @returns { created_at, includes, <one count per area>, restaurant_list: [{ id, name, status: new|exists|invalid, with_data }] } */
async function previewImport(buffer, passphrase) {
  const { zip, manifest } = await openExport(buffer, passphrase);
  const ownerRows = rowsOf(zip, 'owners.json');
  const inFile = new Set(ownerRows.map(r => r.id));
  const ownersKept = ownerRows.filter(r => owners.byId(r.id) || (typeof r.phone === 'string' && owners.byPhone(r.phone))).length;

  const list = rowsOf(zip, 'restaurants.json').map((row) => {
    const usable = isRestaurantId(row.id) && typeof row.name === 'string' && inFile.has(row.owner_id);
    const status = !usable ? 'invalid' : restaurants.byId(row.id) ? 'exists' : 'new';
    return { id: String(row.id), name: String(row.name || row.id), status, with_data: !!zip.getEntry(`tenants/${row.id}.db`) };
  });
  const includes = manifest.includes || {};

  return {
    created_at: typeof manifest.created_at === 'string' ? manifest.created_at : null,
    includes: { tenants: includes.tenants === true, tickets: includes.tickets === true, audit: includes.audit === true },
    subscriptions: byTable('subscriptions', rowsOf(zip, 'subscriptions.json')),
    switches: byTable('feature_switches', rowsOf(zip, 'switches.json')),
    owners: count(ownerRows.length, ownersKept),
    restaurants: count(list.length, list.filter(r => r.status !== 'new').length),
    tickets: byTable('tickets', rowsOf(zip, 'tickets.json')),
    audit: byTable('root_audit', rowsOf(zip, 'audit.json')),
    restaurant_list: list,
  };
}

module.exports = { previewImport };
