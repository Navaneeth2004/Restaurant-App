'use strict';
/** The bill log (what happened to bills), a printed bill being reported, and "Add missed bill". */
const express = require('express');
const access = require('../../middleware/access');
const feature = require('../../middleware/feature');
const ctx = require('../../db/context');
const { handle, fail } = require('../../lib/http');
const { limitParam } = require('../../lib/input');
const pinGuard = require('../../services/staff/pin-guard');
const billEvents = require('../../services/orders/bill-events');
const { billPrinted } = require('../../services/orders/bill-print');
const { addLateBill } = require('../../services/orders/late-bill');
const adjustments = require('../../services/orders/adjustments');
const events = require('../../realtime/order-events');

const router = express.Router();

// the screen tells the server a bill was printed: an open visit is marked (cancels now need approval), a closed bill is a duplicate
router.post('/:id/bill-printed', access.floor, feature.of('waiter', 'admin.floor', 'reports.history'), handle((req, res) => res.json(billPrinted(req.params.id, (req.body || {}).at))));

// the bill as it stands now (discount, charges, tax per rate) and the admin-approved changes to it
router.get('/:id/bill', access.floor, feature.of('waiter', 'admin.floor'), handle((req, res) => res.json(adjustments.quote(req.params.id, req.query.order_type))));
router.patch('/:id/adjust', access.floor, feature.of('waiter', 'admin.floor'), handle(async (req, res) => {
  const bill = await adjustments.apply(req.params.id, req.body || {}, req.body && req.body.order_type);
  events.tablesChanged(req.io);
  res.json(bill);
}));

router.get('/:id/events', access.admin, feature.of('reports.history'), handle((req, res) => res.json(billEvents.forOrder(req.params.id))));

router.get('/log/changes', access.admin, feature.of('reports.deleted'), (req, res) => res.json(billEvents.list(limitParam(req.query.limit, 200, 1000))));

router.post('/late-bill', access.admin, feature.of('orders.late_bill'), handle(async (req, res) => {
  const body = req.body || {};
  const admin = body.pin ? await pinGuard.adminByPin(`dev:${ctx.get().device.id}`, body.pin) : null;
  if (!admin) fail(403, 'Incorrect admin PIN');
  const bill = addLateBill(body, admin.name, req.restaurantId);
  events.tablesChanged(req.io);
  res.status(201).json(bill);
}));

module.exports = router;
