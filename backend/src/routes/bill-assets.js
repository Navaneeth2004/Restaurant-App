'use strict';
/**
 * GET /api/bill-assets/<id> — a picture of a bill design. Public on purpose (an <img> in the root console has no device
 * cookie); the id is 24 random hex characters, and the picture is plain art, never data. Same hardening as /uploads.
 */
const express = require('express');
const access = require('../middleware/access');
const repo = require('../repositories/central/bill-assets.repo');
const { ASSET_RE } = require('../services/billstyles/spec');

const router = express.Router();

router.get('/:id', access.public, (req, res) => {
  const row = ASSET_RE.test(req.params.id) ? repo.get(req.params.id) : null;
  if (!row) return res.status(404).end();
  res.set('Content-Type', 'image/webp');
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  res.set('Content-Security-Policy', "default-src 'none'; img-src 'self'; sandbox");
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Cross-Origin-Resource-Policy', 'same-origin');
  return res.send(row.data);
});

module.exports = router;