'use strict';
const express = require('express');
const access = require('../../middleware/access');
const feature = require('../../middleware/feature');
const { handle } = require('../../lib/http');
const { submitOrder } = require('../../services/orders/submit-order');
const { directBill } = require('../../services/orders/direct-bill');
const replay = require('../../services/orders/replay');
const events = require('../../realtime/order-events');

const router = express.Router();

// Send to kitchen. `items` is ADDITIVE: only this device's new items (see services/orders/submit-order.js).
// `request_id` makes a retry harmless for 7 days: the stored answer is returned, the order is not applied twice.
// `expect` (sent by orders queued while offline) refuses the order if the table moved on, see services/orders/session.js.
router.post('/', access.floor, feature.of('waiter'), handle((req, res) => {
  const { table_id, items, request_id, expect } = req.body || {};
  const result = submitOrder({ tableId: table_id, items, source: 'staff', requestId: request_id, expect });
  if (result.replayed) return res.status(200).json(result.order);
  events.orderSubmitted(req.io, result);
  return res.status(result.isNew ? 201 : 200).json(result.order);
}));

router.post('/direct-bill', access.floor, feature.of('waiter'), handle((req, res) => {
  const { table_id, items, request_id } = req.body || {};
  const seen = replay.get(request_id);
  if (seen) return res.status(200).json(seen);
  const order = directBill({ tableId: table_id, items, requestId: request_id });
  events.tablesChanged(req.io);
  return res.status(201).json(order);
}));

module.exports = router;
