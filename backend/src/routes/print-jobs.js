'use strict';
/** /api/print-jobs: the kitchen screen that prints tickets (KOT) asks for them here. */
const express = require('express');
const access = require('../middleware/access');
const feature = require('../middleware/feature');
const { handle } = require('../lib/http');
const jobs = require('../services/print/jobs');
const rules = require('../services/print/rules');

const router = express.Router();

const kitchenParam = (q) => (q.kitchen_id === undefined || q.kitchen_id === '' ? null : Number(q.kitchen_id));

// which kinds of ticket this kitchen prints; the kitchen's Alerts bar switches them
router.get('/rules', access.any, feature.of('kitchen'), handle((req, res) => res.json(rules.rulesFor(kitchenParam(req.query)))));
router.put('/rules', access.any, feature.of('kitchen'), handle((req, res) => {
  const { kitchen_id: kitchenId, kind, on } = req.body || {};
  rules.setRule(kitchenId === undefined || kitchenId === null ? null : Number(kitchenId), kind, on === true);
  req.io.emit('kitchens_updated');
  res.json(rules.rulesFor(kitchenId === undefined || kitchenId === null ? null : Number(kitchenId)));
}));
router.get('/', access.any, feature.of('kitchen'), handle((req, res) => res.json(jobs.list(kitchenParam(req.query)))));
router.post('/:id/claim', access.any, feature.of('kitchen'), handle((req, res) => res.json(jobs.claim(Number(req.params.id)))));
router.post('/:id/printed', access.any, feature.of('kitchen'), handle((req, res) => { jobs.printed(Number(req.params.id)); res.json({ success: true }); }));
router.post('/:id/failed', access.any, feature.of('kitchen'), handle((req, res) => {
  jobs.failed(Number(req.params.id), (req.body || {}).error);
  res.json({ success: true });
}));
router.post('/:id/reprint', access.any, feature.of('kitchen'), handle((req, res) => res.status(201).json(jobs.reprint(Number(req.params.id)))));

module.exports = router;
