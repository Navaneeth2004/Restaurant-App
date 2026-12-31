'use strict';
/** /api/shifts: the cash drawer. The floor opens, moves cash in or out and closes (with an approval PIN); the admin reads the history. */
const express = require('express');
const access = require('../middleware/access');
const feature = require('../middleware/feature');
const { handle } = require('../lib/http');
const shifts = require('../services/shifts/shifts');

const router = express.Router();

router.get('/current', access.floor, feature.of('waiter', 'admin.floor'), handle((req, res) => res.json(shifts.current())));
router.post('/open', access.floor, feature.of('waiter'), handle(async (req, res) => res.status(201).json(await shifts.open(req.body || {}, (req.body || {}).pin))));
router.post('/move', access.floor, feature.of('waiter'), handle(async (req, res) => res.json(await shifts.move(req.body || {}, (req.body || {}).pin))));
router.post('/close', access.floor, feature.of('waiter'), handle(async (req, res) => res.json(await shifts.close(req.body || {}, (req.body || {}).pin))));
router.get('/', access.admin, feature.of('reports.history'), handle((req, res) => res.json(shifts.list())));

module.exports = router;
