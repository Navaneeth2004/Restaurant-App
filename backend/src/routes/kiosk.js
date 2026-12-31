'use strict';
/**
 * /api/kiosk — customer QR pages (no login; the token identifies the table) plus two staff helpers
 * (/lan-ip, /ensure-token) used to build the QR code. Root can switch QR ordering off ("kiosk"): the customer
 * pages are checked in middleware/gate/kiosk-gate.js, the staff helpers below.
 */
const express = require('express');
const cfg = require('../config/env');
const access = require('../middleware/access');
const feature = require('../middleware/feature');
const { handle, fail } = require('../lib/http');
const { ipKey } = require('../lib/ip');
const { limit } = require('../middleware/rate-limit');
const kioskAccess = require('../services/kiosk/access');
const view = require('../services/kiosk/view');
const actions = require('../services/kiosk/actions');
const readyBoard = require('../services/kiosk/ready-board');
const events = require('../realtime/order-events');

const router = express.Router();
// per table AND network: guests on one venue Wi-Fi no longer share one budget with every other table
const byTable = (req) => `${req.params.token}|${ipKey(req.ip)}`;
const orderLimit = limit({ windowMs: 60 * 1000, max: 30, message: 'Too many orders from this table. Please wait a moment.', key: byTable });
const billLimit = limit({ windowMs: 60 * 1000, max: 15, message: 'Please wait a moment before asking again.', key: byTable });
const tableOf = (req) => kioskAccess.requireTable(req.params.token);

// staff helpers (declared first so they are not mistaken for a token)
router.get('/lan-ip', access.floor, feature.of('kiosk'), (req, res) => res.json({ ip: cfg.DEPLOYMENT === 'local' ? kioskAccess.lanIp() : null }));
router.post('/ensure-token', access.floor, feature.of('kiosk'), handle((req, res) => {
  const { table_id } = req.body || {};
  if (!table_id) fail(400, 'table_id required');
  res.json({ token: kioskAccess.ensureToken(req.restaurantId, table_id) });
}));

/** The link of the order-ready screen (a TV facing the customers). `renew` makes a new link; the old one stops working. */
router.post('/ready-token', access.admin, feature.of('kitchen', 'admin.floor'), handle((req, res) => res.json({ token: readyBoard.tokenFor(req.restaurantId, (req.body || {}).renew === true) })));

// customer pages
router.get('/:token', access.public, handle((req, res) => res.json(view.tableInfo(tableOf(req)))));
router.get('/:token/menu', access.public, handle((req, res) => { res.json(view.menuForCustomer(tableOf(req))); }));
router.get('/:token/ready', access.public, handle((req, res) => res.json(readyBoard.board(req.params.token))));
router.get('/:token/orders', access.public, handle((req, res) => res.json(view.tableOrders(tableOf(req)))));

router.post('/:token/order', access.public, orderLimit, handle((req, res) => {
  const result = actions.placeOrder(tableOf(req), req.body || {});
  events.orderSubmitted(req.io, result);
  res.status(result.isNew ? 201 : 200).json(result.order);
}));

router.post('/:token/bill', access.public, billLimit, handle((req, res) => {
  const table = tableOf(req);
  actions.requestBill(table, req.body || {});
  events.tablesChanged(req.io);
  events.billRequested(req.io, table);
  res.json({ success: true, message: 'Bill requested. Your waiter will be with you shortly.' });
}));

module.exports = router;
