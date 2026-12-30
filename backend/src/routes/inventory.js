'use strict';
/** /api/inventory: raw-material stock (admin). */
const express = require('express');
const access = require('../middleware/access');
const feature = require('../middleware/feature');
const { handle } = require('../lib/http');
const stock = require('../services/inventory/stock');
const analytics = require('../services/inventory/analytics');
const recipes = require('../services/inventory/recipes');
const { dayOffsetFromQuery } = require('../lib/local-time');

const router = express.Router();
const on = feature.of('inventory.stock');
const analyticsOn = feature.of('inventory.analytics');
const recipesOn = feature.of('inventory.recipes');
const changed = (req) => req.io.emit('inventory_updated');
const body = (req) => req.body || {};

router.get('/', access.any, on, handle((req, res) => res.json(stock.list())));
router.post('/ingredients', access.admin, on, handle((req, res) => { const out = stock.create(body(req)); changed(req); res.status(201).json(out); }));
router.put('/ingredients/:id', access.admin, on, handle((req, res) => { const out = stock.update(Number(req.params.id), body(req)); changed(req); res.json(out); }));
router.delete('/ingredients/:id', access.admin, on, handle((req, res) => { const out = stock.remove(Number(req.params.id)); changed(req); res.json(out); }));
router.get('/ingredients/:id/history', access.any, on, handle((req, res) => res.json(stock.history(Number(req.params.id), req.query.limit))));
router.post('/receive', access.any, on, handle((req, res) => { const out = stock.receive(body(req)); changed(req); res.status(201).json(out); }));
router.post('/wastage', access.any, on, handle((req, res) => { const out = stock.wastage(body(req)); changed(req); res.status(201).json(out); }));
router.post('/stocktake', access.any, on, handle((req, res) => { const out = stock.stocktake(body(req)); changed(req); res.status(201).json(out); }));

// recipes (admin, optional): what a portion of a dish takes from stock; the owner switches them on in `config`
router.get('/recipes/config', access.admin, on, recipesOn, handle((req, res) => res.json(recipes.config())));
router.put('/recipes/config', access.admin, on, recipesOn, handle((req, res) => { const out = recipes.setConfig(body(req)); changed(req); res.json(out); }));
router.get('/recipes', access.admin, on, recipesOn, handle((req, res) => res.json(recipes.list(dayOffsetFromQuery(req)))));
router.get('/recipes/:id', access.admin, on, recipesOn, handle((req, res) => res.json(recipes.get(Number(req.params.id)))));
router.put('/recipes/:id', access.admin, on, recipesOn, handle((req, res) => res.json(recipes.save(Number(req.params.id), body(req)))));
router.post('/recipes/:id/copy', access.admin, on, recipesOn, handle((req, res) => res.json(recipes.copy(Number(req.params.id), Number(body(req).from_id)))));

// analytics (admin): one payload for a date range, the filtered ledger, and one ingredient's stock over time
router.get('/analytics', access.admin, on, analyticsOn, handle((req, res) => res.json(analytics.build({ from: req.query.from, to: req.query.to, offset: dayOffsetFromQuery(req) }))));
router.get('/ledger', access.admin, on, analyticsOn, handle((req, res) => res.json(analytics.ledger({ ...req.query, offset: dayOffsetFromQuery(req) }))));
router.get('/ingredients/:id/series', access.admin, on, analyticsOn, handle((req, res) => res.json(analytics.series(Number(req.params.id), { from: req.query.from, to: req.query.to, offset: dayOffsetFromQuery(req) }))));

module.exports = router;
