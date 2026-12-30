'use strict';
/**
 * /api/backup (admin only): download / restore THIS restaurant as a zip (restaurant.db + uploads/).
 * Both need a recent admin-PIN confirmation when the restaurant enabled the admin lock.
 */
const express = require('express');
const cfg = require('../config/env');
const access = require('../middleware/access');
const adminLock = require('../middleware/admin-lock');
const feature = require('../middleware/feature');
const { handle, fail } = require('../lib/http');
const { createBackupArchive } = require('../services/backup/snapshot');
const { restoreFromZip, previewRestore } = require('../services/backup/restore');
const { makeMemoryUploader, isZip } = require('../services/files/uploader');

const router = express.Router();
const upload = makeMemoryUploader(cfg.MAX_RESTORE_MB, isZip, 'ZIP files only');

router.get('/info', access.admin, feature.of('backup.download', 'backup.restore'), (req, res) => res.json({ mode: 'cloud', manual: true, local: false, drive: false }));

router.get('/download', access.admin, feature.of('backup.download'), adminLock.guard, handle(async (req, res) => {
  const { filename, archive, cleanup } = await createBackupArchive(req.restaurantId);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  archive.on('error', (e) => { console.error('[Backup]', e.message); res.end(); });
  res.on('close', () => { if (!res.writableFinished) archive.abort(); cleanup(); });   // client gone: stop and delete the temp copy
  archive.pipe(res);
}));

// what restoring this file would do to the invoice numbers (nothing is changed)
router.post('/restore/preview', access.admin, feature.of('backup.restore'), adminLock.guard, upload.single('backup'), handle((req, res) => {
  if (!req.file) fail(400, 'No file uploaded');
  res.json(previewRestore(req.restaurantId, req.file.buffer));
}));

router.post('/restore', access.admin, feature.of('backup.restore'), adminLock.guard, upload.single('backup'), handle((req, res) => {
  if (!req.file) fail(400, 'No file uploaded');
  const { imagesRestored } = restoreFromZip(req.restaurantId, req.file.buffer);
  ['tables_updated', 'menu_updated', 'categories_updated'].forEach(e => req.io.emit(e));
  res.json({ success: true, message: `Restored. ${imagesRestored} images restored. Everyone must log in again.`, images_restored: imagesRestored });
}));

module.exports = router;
