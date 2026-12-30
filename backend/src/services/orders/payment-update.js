'use strict';
/** Admin edit of a finished bill: payment info and customer info. The bill's date never changes (a missed bill is added with "Add missed bill"). */
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { clip, isNum } = require('../../lib/input');
const { isGstin } = require('../../lib/gstin');
const { round2 } = require('../../lib/money');
const orders = require('../../repositories/orders/orders.repo');
const { METHODS } = require('./close-session');
const billEvents = require('./bill-events');

const MAX_AMOUNT = 10000000;

function amount(v, label) {
  if (v === undefined || v === null) return null;
  if (!isNum(v) || v < 0 || v > MAX_AMOUNT) fail(400, `${label} is not valid.`);
  return round2(v);
}

/** @returns { success, edited_at, audit } — `audit` (before/after) is for the root console's audit log only; the bill log keeps its own copy. */
function updatePayment(orderId, body = {}, adminName = null) {
  if (!body.payment_method) fail(400, 'payment_method required');
  if (body.created_at) fail(400, "A bill's date cannot be changed. If a bill was missed, add it with \"Add missed bill\".");
  const method = clip(body.payment_method, 30).toLowerCase();
  if (!METHODS.includes(method)) fail(400, 'Unknown payment method.');
  const order = orders.byId(orderId);
  if (!order) fail(404, 'Order not found');

  const orderType = body.order_type === 'parcel' || body.order_type === 'dine_in' ? body.order_type : null;
  const editedAt = new Date().toISOString();
  const paid = amount(body.amount_paid, 'The amount paid');
  const change = amount(body.change_amount, 'The change') ?? 0;

  return tx(() => {
    const target = order.session_id ? (orders.canonicalOfSession(order.table_id, order.session_id) || order) : order;
    const before = orders.byId(target.id);
    const gstin = clip(body.customer_gstin, 20).toUpperCase();
    if (gstin && gstin !== (before.customer_gstin || '') && !isGstin(gstin)) fail(400, 'That customer GSTIN is not valid.');

    orders.editPayment(target.id, {
      method,
      details: body.payment_details ? JSON.stringify(body.payment_details) : null,
      change,
      customerName: clip(body.customer_name, 80) || null,
      customerPhone: clip(body.customer_phone, 20) || null,
      customerGstin: gstin || null,
      amountPaid: paid, orderType, editedAt,
    });
    if (order.session_id) {
      orders.clearPaymentElsewhere(order.table_id, order.session_id, target.id);
      if (orderType) orders.setOrderTypeForSession(order.table_id, order.session_id, orderType);
    }
    const after = orders.byId(target.id);
    const pick = (o) => ({ method: o.payment_method, amount_paid: o.amount_paid, order_type: o.order_type, customer_name: o.customer_name, customer_phone: o.customer_phone, customer_gstin: o.customer_gstin });
    billEvents.record('edit', target, { by: adminName, detail: { before: pick(before), after: pick(after) } });
    return {
      success: true, edited_at: editedAt,
      audit: {
        before: { method: before.payment_method, amount_paid: before.amount_paid, order_type: before.order_type },
        after: { method, amount_paid: paid, order_type: orderType || undefined },
      },
    };
  });
}

module.exports = { updatePayment };
