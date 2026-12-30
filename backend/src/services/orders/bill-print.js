'use strict';
/**
 * The app learns that a bill was printed. While the visit is still open, this marks it: from then on a cancel needs the admin's
 * approval (services/orders/cancel-approval.js). A bill that was already closed is a duplicate: the copy number goes on the paper.
 */
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { billOf, liveAdjust } = require('../billing/bill-lines');
const orderItems = require('../../repositories/orders/order-items.repo');
const orders = require('../../repositories/orders/orders.repo');
const events = require('../../repositories/orders/bill-events.repo');
const settings = require('../../repositories/catalog/settings.repo');
const billEvents = require('./bill-events');

/** @returns { copy, duplicate } copy 1 = the first print; a closed bill printed again is a duplicate (copy 2 or more) */
function billPrinted(orderId) {
  const order = orders.byId(orderId);
  if (!order) fail(404, 'Order not found');
  const before = events.countPrints(order);

  if (order.status === 'closed') {
    const copy = Math.max(2, before + 1);
    billEvents.record('reprint', order, { detail: { copy } });
    return { copy, duplicate: true };
  }
  return tx(() => {
    const open = orders.openInSession(order.table_id, order.session_id);
    const total = billOf(orderItems.attachTo(open), { rate: settings.taxPercent(), adjust: liveAdjust(open) }).total;
    orders.markBillPrinted(order.table_id, order.session_id, new Date().toISOString(), total);
    billEvents.record('print', order, { detail: { total } });
    return { copy: before + 1, duplicate: false };
  });
}

module.exports = { billPrinted };
