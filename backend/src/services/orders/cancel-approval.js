'use strict';
/**
 * When a cancel needs someone senior. A waiter may cancel freely only while the order is still fresh (a typo: the owner sets how many seconds,
 * default 120), and never once the kitchen marked the dish ready (it is cooked). After that, once the food was served, or once the bill was printed (it changes what the guest was told to pay), a cancel needs
 * the PIN of an admin or a supervisor and a reason. Every cancel is written to the bill log with who asked and who approved.
 */
const { HttpError } = require('../../lib/http');
const { clip } = require('../../lib/input');
const { round2 } = require('../../lib/money');
const orders = require('../../repositories/orders/orders.repo');
const orderItems = require('../../repositories/orders/order-items.repo');
const rules = require('../catalog/approval-settings');
const approvals = require('../staff/approvals');
const billEvents = require('./bill-events');

const MIN_REASON = 3;
const WHY = {
  printed: 'The bill was already printed.',
  served: 'This order was already served.',
  ready: 'The kitchen already marked this food ready.',
  late: 'This order was placed a while ago.',
};

/** 'printed' | 'served' | 'ready' | 'late', or null when the cancel is free. `itemId`: the one line being cancelled (without it, the whole round). */
function whyNeeded(order, itemId) {
  if (orders.billPrintedInSession(order.table_id, order.session_id)) return 'printed';
  if (order.status === 'delivered') return 'served';
  if (orderItems.anyReady(order.id, itemId)) return 'ready';
  if (Date.now() - Date.parse(order.created_at) > rules.read().graceSeconds * 1000) return 'late';
  return null;
}

/** @returns { order, why, approvedBy, reason } (order null when there is nothing to cancel; throws 403 `cancel_needs_approval` without a valid PIN and reason) */
async function approve(orderId, body = {}) {
  const order = orders.byId(orderId);
  if (!order || order.status === 'closed') return { order: null };
  const why = whyNeeded(order, Number(body.item_id) || null);
  if (!why) return { order, why: null };
  const reason = clip(body.reason, 200);
  if (!body.pin || reason.length < MIN_REASON) {
    throw new HttpError(403, `${WHY[why]} An admin or a supervisor must approve this cancel: enter their PIN and the reason.`, { code: 'cancel_needs_approval', why });
  }
  const who = await approvals.approver(body.pin, { action: 'cancel' });
  return { order, why, approvedBy: who.name, reason };
}

/** @param approval what approve() returned; @param what { items: [{name, quantity, price}], whole_round? } */
function log(approval, what) {
  if (!approval.order) return;
  const value = round2(what.items.reduce((s, i) => s + (Number(i.price) || 0) * i.quantity, 0));
  const kind = approval.why === 'printed' ? 'cancel_after_print' : 'cancel';
  billEvents.record(kind, approval.order, {
    approvedBy: approval.approvedBy, reason: approval.reason, detail: { ...what, value, why: approval.why ?? 'quick' },
  });
}

module.exports = { approve, log };
