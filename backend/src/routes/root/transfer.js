'use strict';
/** Root console: export everything to a file (optionally encrypted) and import such a file on another server. */
const express = require('express');
const access = require('../../middleware/access');
const { handle, fail } = require('../../lib/http');
const { encryptStream } = require('../../lib/pos-crypto');
const { makeMemoryUploader } = require('../../services/files/uploader');
const { assertRootPassword } = require('../../services/root/transfer-guard');
const { createExport } = require('../../services/root/export-archive');
const { runImport } = require('../../services/root/import-run');
const { previewImport } = require('../../services/root/import-preview');
const audit = require('../../services/root/audit');
const { actorOf } = require('./helpers');

const router = express.Router();
const MIN_PASSPHRASE = 8;
const upload = makeMemoryUploader(250, (file) => /\.(zip|enc)$/i.test(file.originalname), 'Export files only (.zip or .zip.enc)');

router.post('/export', access.root, handle(async (req, res) => {
  const b = req.body || {};
  await assertRootPassword(req.root.owner.id, b.password);
  const passphrase = String(b.passphrase || '');
  if (passphrase && passphrase.length < MIN_PASSPHRASE) fail(400, `The passphrase needs at least ${MIN_PASSPHRASE} characters.`);

  const include = { tenants: b.tenants === true, tickets: b.tickets === true, audit: b.audit === true };
  const out = await createExport(include);
  audit.record(actorOf(req), 'root.export', undefined, { ...include, encrypted: !!passphrase });
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="pos-export_${out.stamp}.zip${passphrase ? '.enc' : ''}"`);
  out.archive.on('error', (e) => { console.error('[root export]', e.message); res.end(); });
  res.on('close', () => { if (!res.writableFinished) out.archive.abort(); out.cleanup(); });
  (passphrase ? out.archive.pipe(await encryptStream(passphrase)) : out.archive).pipe(res);
}));

// read-only: what the import would add and what it would keep (same password + file as the import itself)
router.post('/import/preview', access.root, upload.single('file'), handle(async (req, res) => {
  if (!req.file) fail(400, 'No file uploaded');
  const b = req.body || {};
  await assertRootPassword(req.root.owner.id, b.password);
  res.json(await previewImport(req.file.buffer, String(b.passphrase || '')));
}));

router.post('/import', access.root, upload.single('file'), handle(async (req, res) => {
  if (!req.file) fail(400, 'No file uploaded');
  const b = req.body || {};
  await assertRootPassword(req.root.owner.id, b.password);
  const result = await runImport(req.file.buffer, String(b.passphrase || ''));
  audit.record(actorOf(req), 'root.import', undefined, {
    restaurants_added: result.restaurants.added, restaurants_skipped: result.restaurants.skipped, errors: result.errors.length,
  });
  res.json(result);
}));

module.exports = router;
