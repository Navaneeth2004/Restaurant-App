'use strict';
/** /api/bill-styles — the bill styles a restaurant may use. The admin picks one; every bill then uses it. */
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
  const { slug } = req.body || {};
  selection.select(restaurant(), slug === undefined || slug === '' ? null : slug);
  res.json({ success: true });
}));

// the waiter prints bills too: any floor staff reads the style the bills use (null = the standard look)
router.get('/current', access.floor, on, (req, res) => res.json(selection.current(restaurant())));

module.exports = router;
