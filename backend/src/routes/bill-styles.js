'use strict';
/** /api/bill-styles — the bill styles a restaurant may use. The admin picks one for every bill, and may pick another for parcel bills. */
const express = require('express');
const access = require('../middleware/access');
const feature = require('../middleware/feature');
const ctx = require('../db/context');
const { handle } = require('../lib/http');
const selection = require('../services/billstyles/selection');

const router = express.Router();
const on = feature.of('bills.styles');
const restaurant = () => ctx.get().restaurant;

router.get('/', access.admin, on, (req, res) => res.json(selection.list(restaurant())));

router.put('/selected', access.admin, on, handle((req, res) => {
  const { slug, for: kind } = req.body || {};
  selection.select(restaurant(), slug === undefined || slug === '' ? null : slug, kind === 'parcel');
  res.json({ success: true });
}));

router.get('/choice', access.admin, on, (req, res) => res.json(selection.choice()));

// the waiter prints bills too: any floor staff reads the style the bills use (null = the standard look); ?for=parcel for parcel bills
router.get('/current', access.floor, on, (req, res) => res.json(selection.current(restaurant(), req.query.for === 'parcel')));

module.exports = router;
