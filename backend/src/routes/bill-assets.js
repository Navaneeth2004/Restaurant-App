'use strict';
/**
 * /api/bill-assets — the pictures of a restaurant's bill designs. The admin uploads one (field "image"; the answer is its id, used by a picture block);
 * staff who print bills load it as an <img>. The id is 24 random hex characters, and the picture is plain art, never data. Same hardening as /uploads.
 */
const express = require('express');
const access = require('../middleware/access');
const adminLock = require('../middleware/admin-lock');
const feature = require('../middleware/feature');
const { handle, fail } = require('../lib/http');
const repo = require('../repositories/catalog/bill-assets.repo');
const assets = require('../services/billstyles/assets');
const { ASSET_RE } = require('../services/billstyles/spec');
const { makeMemoryUploader } = require('../services/files/uploader');

const router = express.Router();
const on = feature.of('bills.styles');
const upload = makeMemoryUploader(4, (file) => /^image\/(png|jpeg|webp|gif)$/.test(file.mimetype), 'PNG, JPG, WebP or GIF pictures only (export designs as PNG)');

router.get('/:id', access.floor, on, (req, res) => {
  const row = ASSET_RE.test(req.params.id) ? repo.get(req.params.id) : null;
  if (!row) return res.status(404).end();
  res.set('Content-Type', 'image/webp');
  res.set('Cache-Control', 'private, max-age=31536000, immutable');
  res.set('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Cross-Origin-Resource-Policy', 'same-origin');
  return res.send(row.data);
});

router.post('/', access.admin, on, adminLock.guard, upload.single('image'), handle(async (req, res) => {
  if (!req.file) fail(400, 'No file uploaded');
  res.status(201).json(await assets.store(req.file.buffer));
}));

module.exports = router;
