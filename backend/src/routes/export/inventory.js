'use strict';
const express = require('express');
const access = require('../../middleware/access');
const adminLock = require('../../middleware/admin-lock');
const feature = require('../../middleware/feature');
const { offsetFromQuery } = require('../../lib/local-time');
const inventoryExport = require('../../services/inventory/export');

const router = express.Router();

// the stock list (with value), the movement ledger and wastage, as CSV or JSON; needs the admin PIN like the other exports
router.get('/inventory', access.admin, feature.of('export.inventory'), adminLock.guard, (req, res) => {
  const file = inventoryExport.create(req.query.type, { ...req.query, offset: offsetFromQuery(req) });
  if (req.query.format === 'json') {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="${file.filename}.json"`);
    return res.json(file.json);
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${file.filename}.csv"`);
  return res.send(file.csv);
});

module.exports = router;
