'use strict';
/** /api/customers: customer accounts (khata) and advances. The floor looks customers up and adds them; money received needs an approval PIN. */
const express = require('express');
const access = require('../middleware/access');
const feature = require('../middleware/feature');
const { handle, fail } = require('../lib/http');
const customers = require('../services/customers');

const router = express.Router();
const SEE = feature.of('waiter', 'reports.history');

router.get('/', access.floor, SEE, handle((req, res) => res.json(customers.search(req.query.q || ''))));
router.post('/', access.floor, SEE, handle((req, res) => res.status(201).json(customers.create(req.body || {}))));
router.patch('/:id', access.admin, feature.of('reports.history'), handle((req, res) => res.json(customers.update(Number(req.params.id), req.body || {}))));
router.get('/:id/ledger', access.admin, feature.of('reports.history'), handle((req, res) => {
  const customer = customers.byId(Number(req.params.id));
  if (!customer) fail(404, 'Customer not found');
  res.json({ customer, entries: customers.ledger(customer.id) });
}));
router.post('/:id/receive', access.floor, SEE, handle(async (req, res) => res.status(201).json(await customers.receive(Number(req.params.id), req.body || {}))));

module.exports = router;
