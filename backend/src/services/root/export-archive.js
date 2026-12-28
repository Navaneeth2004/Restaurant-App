'use strict';
/**
 * The root export: one zip with the subscriptions, global switches, bill styles (designs, rules, pictures), owners and restaurants (always), and optionally
 * every restaurant's database + photos, the support tickets and the audit log. Devices and root accounts are never included.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const archiver = require('archiver');
const cfg = require('../../config/env');
const transfer = require('../../repositories/central/transfer.repo');
const { snapshotRestaurant } = require('../backup/snapshot');

const FORMAT = 'pos-root-export';
const VERSION = 1;

const json = (archive, name, value) => archive.append(JSON.stringify(value, null, 2), { name });

/** @param include { tenants, tickets, audit } booleans. @returns { archive, cleanup, stamp } — the caller pipes `archive` and calls `cleanup()` when done. */
async function createExport(include) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pos_export_'));
  fs.chmodSync(dir, 0o700);
  const cleanup = () => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) { /* already gone */ } };
  const archive = archiver('zip', { zlib: { level: 6 } });
  archive.on('close', cleanup);
  archive.on('error', cleanup);

  try {
    const restaurants = transfer.allRestaurants();
    const owners = transfer.allOwners();
    const styles = transfer.allBillStyles();
    json(archive, 'manifest.json', {
      format: FORMAT, version: VERSION, created_at: new Date().toISOString(), includes: include,
      counts: { restaurants: restaurants.length, owners: owners.length, bill_styles: styles.length },
    });
    json(archive, 'subscriptions.json', transfer.allSubscriptions());
    json(archive, 'switches.json', transfer.allSwitches());
    json(archive, 'bill-styles.json', styles);
    json(archive, 'bill-style-rules.json', transfer.allBillStyleRules());
    const pictures = transfer.allBillAssets();
    json(archive, 'bill-assets.json', pictures.map(({ id, created_at }) => ({ id, created_at })));
    pictures.forEach(p => archive.append(p.data, { name: `bill-assets/${p.id}.webp` }));
    json(archive, 'owners.json', owners);
    json(archive, 'restaurants.json', restaurants);

    if (include.tenants) {
      for (const r of restaurants) {
        const tmp = path.join(dir, `${r.id}.db`);
        await snapshotRestaurant(r.id, tmp);
        archive.file(tmp, { name: `tenants/${r.id}.db` });
        const uploads = path.join(cfg.FILES_DIR, r.id, 'uploads');
        if (fs.existsSync(uploads)) archive.directory(uploads, `files/${r.id}`);
      }
    }
    if (include.tickets) {
      const tickets = transfer.allTickets();
      json(archive, 'tickets.json', tickets);
      for (const t of tickets) {
        const file = t.screenshot_file ? path.join(cfg.TICKETS_DIR, path.basename(t.screenshot_file)) : null;
        if (file && fs.existsSync(file)) archive.file(file, { name: `tickets/${path.basename(file)}` });
      }
    }
    if (include.audit) json(archive, 'audit.json', transfer.allAudit());
  } catch (e) { cleanup(); throw e; }

  archive.finalize();
  return { archive, cleanup, stamp: new Date().toISOString().slice(0, 10) };
}

module.exports = { createExport, FORMAT, VERSION };
