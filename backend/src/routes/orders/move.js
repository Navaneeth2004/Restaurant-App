'use strict';
const express = require('express');
const access = require('../../middleware/access');
const feature = require('../../middleware/feature');
const { handle } = require('../../lib/http');
const { moveTable } = require('../../services/orders/move-table');
const events = require('../../realtime/order-events');

const router = express.Router();

// move a running visit to an empty table, or merge it into an occupied one
router.post('/move-table', access.floor, feature.of('waiter'), handle((req, res) => {
  const { from_table_id, to_table_id } = req.body || {};
  const result = moveTable(from_table_id, to_table_id);
  events.tablesMoved(req.io, result);
  res.json({ mode: result.mode, from: result.from, to: result.to });
}));

module.exports = router;
