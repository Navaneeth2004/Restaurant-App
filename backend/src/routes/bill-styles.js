'use strict';
/** /api/bill-styles — the restaurant's own bill styles. The admin designs them, picks one for every bill, and may pick another for parcel bills. */
const express = require('express');
const access = require('../middleware/access');
const adminLock = require('../middleware/admin-lock');
const feature = require('../middleware/feature');
const { handle } = require('../lib/http');
const selection = require('../services/billstyles/selection');
const styles = require('../services/billstyles/styles');

const router = express.Router();
const on = feature.of('bills.styles');

router.get('/', access.admin, on, (req, res) => res.json(selection.list()));

router.post('/', access.admin, on, adminLock.guard, handle((req, res) => res.status(201).json(styles.create(req.body || {}))));

router.put('/selected', access.admin, on, handle((req, res) => {
  const { slug, for: kind } = req.body || {};
  selection.select(slug === undefined || slug === '' ? null : slug, kind === 'parcel');
  res.json({ success: true });
}));

router.get('/choice', access.admin, on, (req, res) => res.json(selection.choice()));

// the waiter prints bills too: any floor staff reads the style the bills use (null = the standard look); ?for=parcel for parcel bills
router.get('/current', access.floor, on, (req, res) => res.json(selection.current(req.query.for === 'parcel')));

router.put('/:slug', access.admin, on, adminLock.guard, handle((req, res) => res.json(styles.update(req.params.slug, req.body || {}))));

router.delete('/:slug', access.admin, on, adminLock.guard, handle((req, res) => {
  styles.remove(req.params.slug);
  res.json({ success: true });
}));

module.exports = router;
