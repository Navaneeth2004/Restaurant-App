'use strict';
const express = require('express');
const access = require('../../middleware/access');
const feature = require('../../middleware/feature');
const { handle } = require('../../lib/http');
const { cancelItem, cancelRound } = require('../../services/orders/cancel');
const cancelApproval = require('../../services/orders/cancel-approval');
const { deliver } = require('../../services/orders/deliver');
const { closeSession } = require('../../services/orders/close-session');
const { splitClose } = require('../../services/orders/split-close');
const { markReady } = require('../../services/orders/kitchen-ready');
const { fire } = require('../../services/orders/fire');
const approvals = require('../../services/staff/approvals');
const events = require('../../realtime/order-events');

const router = express.Router();

router.patch('/:id/cancel-item', access.floor, feature.of('waiter'), handle(async (req, res) => {
  const approval = await cancelApproval.approve(req.params.id, req.body);
  const result = cancelItem(req.params.id, (req.body || {}).item_id);
  cancelApproval.log(approval, { items: [{ name: result.cancelledItem.name, quantity: result.cancelledItem.quantity, price: result.cancelledItem.price }] });
  events.itemCancelled(req.io, req.params.id, result);
  res.json(result.updatedOrder || { success: true });
}));

router.patch('/:id/cancel', access.floor, feature.of('waiter'), handle(async (req, res) => {
  const approval = await cancelApproval.approve(req.params.id, req.body);
  const result = cancelRound(req.params.id);
  cancelApproval.log(approval, { items: result.items.map(i => ({ name: i.name, quantity: i.quantity, price: i.price })), whole_round: true });
  events.roundCancelled(req.io, req.params.id, result);
  res.json({ success: true });
}));

/** The waiter fires held lines: `item_ids` (or all held lines of the round). The kitchen screens update and the tickets print. */
router.patch('/:id/fire', access.floor, feature.of('waiter'), handle((req, res) => {
  const out = fire(req.params.id, (req.body || {}).item_ids);
  events.orderUpdated(req.io, out.order);
  res.json(out.order);
}));

// kitchen marks an order delivered (the waiter's "generate bill" also delivers a round that is still in the kitchen)
router.patch('/:id/deliver', access.any, feature.of('kitchen', 'waiter'), handle((req, res) => {
  const updated = deliver(req.params.id);
  events.orderDelivered(req.io, updated);
  res.json(updated);
}));

// one kitchen says its part of the order is ready; the order is delivered once every kitchen has
router.patch('/:id/ready', access.any, feature.of('kitchen'), handle((req, res) => {
  const result = markReady(req.params.id, Number((req.body || {}).kitchen_id));
  if (result.delivered) events.orderDelivered(req.io, result.order); else events.orderUpdated(req.io, result.order);
  res.json(result);
}));

// a bill put on a customer's account (credit) needs an admin's or a supervisor's PIN, checked here before the bill is closed
router.patch('/:id/close', access.floor, feature.of('waiter'), handle(async (req, res) => {
  const body = req.body || {};
  const approved = String(body.payment_method).toLowerCase() === 'account' ? await approvals.approver(body.pin, { action: 'account' }) : null;
  const result = closeSession(req.params.id, body, { approvedBy: approved && approved.name });
  if (result.alreadyClosed) return res.json({ success: true, note: 'Order was already closed by another device.' });
  // every round that was closed is announced, so kitchen screens and customer phones drop all of them
  const held = new Set(result.pendingOrders.map(o => o.id));
  result.closedIds.forEach(id => events.orderClosed(req.io, id, result.tableId, held.has(id)));
  result.pendingOrders.forEach(o => events.orderUpdated(req.io, o));
  events.tablesChanged(req.io);
  return res.json({ success: true });
}));

// the bill of a table split into several bills (each its own invoice and payment), all closed at once; a part on a customer's account needs an admin's or a supervisor's PIN
router.post('/:id/split-close', access.floor, feature.of('waiter'), handle(async (req, res) => {
  const body = req.body || {};
  const onAccount = Array.isArray(body.parts) && body.parts.some(p => p && String(p.payment_method).toLowerCase() === 'account');
  const approved = onAccount ? await approvals.approver(body.pin, { action: 'account' }) : null;
  const result = splitClose(req.params.id, body, { approvedBy: approved && approved.name });
  [...result.closedIds, ...result.removedIds].forEach(id => events.orderClosed(req.io, id, result.tableId, false));
  events.tablesChanged(req.io);
  res.status(201).json({ parts: result.parts });
}));

module.exports = router;
