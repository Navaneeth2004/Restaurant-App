'use strict';
/** Bill styles backup/move (admin): zip with bill-styles.json + bill-assets/. */
const express = require('express');
const access = require('../../middleware/access');
const adminLock = require('../../middleware/admin-lock');
const feature = require('../../middleware/feature');
const { handle } = require('../../lib/http');
const { createStylesArchive, importStyles } = require('../../services/backup/bill-styles-export');
const { makeMemoryUploader, isZip } = require('../../services/files/uploader');

const router = express.Router();
const upload = makeMemoryUploader(25, isZip, 'ZIP files only');
const on = feature.of('bills.styles');

router.get('/bill-styles', access.admin, on, adminLock.guard, (req, res) => {
  const { filename, archive } = createStylesArchive();
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  archive.on('error', (e) => { console.error('[bill styles export]', e.message); res.end(); });
  archive.pipe(res);
});

router.post('/bill-styles/import', access.admin, on, adminLock.guard, upload.single('stylezip'), handle(async (req, res) => {
  res.json({ success: true, ...await importStyles(req.file ? req.file.buffer : Buffer.alloc(0)) });
}));

module.exports = router;
