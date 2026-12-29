'use strict';
/** /api/print-jobs: the kitchen screen that prints tickets (KOT) asks for them here. */
const express = require('express');
const access = require('../middleware/access');
const feature = require('../middleware/feature');
const { handle } = require('../lib/http');
const jobs = require('../services/print/jobs');
const rules = require('../services/print/rules');
const helper = require('../services/print/helper');
const billJobs = require('../services/print/bill-jobs');
const ctx = require('../db/context');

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
// helper_online: a print helper is taking the tickets, so a kitchen screen must not print them too
router.get('/', access.any, feature.of('kitchen'), handle((req, res) => {
  if (req.query.printing === '1') helper.screenSeen(ctx.restaurantId(), kitchenParam(req.query)); // this screen prints tickets
  res.json({ ...jobs.list(kitchenParam(req.query)), helper_online: helper.onlineCount(ctx.restaurantId(), kitchenParam(req.query)) > 0 });
}));
// a waiter sees tickets that did not print, and can print one again (after confirming on screen)
router.get('/problems', access.floor, feature.of('waiter', 'admin.floor'), handle((req, res) => res.json(jobs.problems().map(j => ({ ...j, printer_online: helper.printerOnline(ctx.restaurantId(), j.kitchen_id) })))));
router.post('/problems/:id/reprint', access.floor, feature.of('waiter', 'admin.floor'), handle((req, res) => res.status(201).json(jobs.reprint(Number(req.params.id)))));
router.get('/helper', access.any, feature.of('kitchen', 'waiter', 'admin.floor'), handle((req, res) => res.json({ online: helper.onlineCount(ctx.restaurantId()), bill: helper.onlineCount(ctx.restaurantId(), 'bill') })));

// a customer bill goes to the print helper's bill printer (the waiter confirmed first); 409 = none is connected, so print from the browser instead
router.post('/bill', access.floor, feature.of('waiter', 'admin.floor'), handle((req, res) => res.status(201).json(billJobs.create(req.body))));
router.get('/bill/:id', access.floor, feature.of('waiter', 'admin.floor'), handle((req, res) => res.json(billJobs.status(Number(req.params.id)))));
router.post('/:id/claim', access.any, feature.of('kitchen'), handle((req, res) => res.json(jobs.claim(Number(req.params.id)))));
router.post('/:id/printed', access.any, feature.of('kitchen'), handle((req, res) => { jobs.printed(Number(req.params.id)); res.json({ success: true }); }));
router.post('/:id/failed', access.any, feature.of('kitchen'), handle((req, res) => {
  jobs.failed(Number(req.params.id), (req.body || {}).error);
  res.json({ success: true });
}));
router.post('/:id/reprint', access.any, feature.of('kitchen'), handle((req, res) => res.status(201).json(jobs.reprint(Number(req.params.id)))));

module.exports = router;
