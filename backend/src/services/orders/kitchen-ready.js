'use strict';
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const orders = require('../../repositories/orders/orders.repo');
const orderItems = require('../../repositories/orders/order-items.repo');
const kitchens = require('../../repositories/catalog/kitchens.repo');
const { deliver } = require('./deliver');

/**
 * One kitchen says "my items of this order are ready". When every kitchen has done so, the order is delivered the
 * usual way (table -> "waiting for bill"). @returns { order, delivered }
 */
function markReady(orderId, kitchenId) {
  const kitchen = Number.isInteger(kitchenId) ? kitchens.byId(kitchenId) : null;
  if (!kitchen) fail(400, 'Choose a kitchen.');

  const allReady = tx(() => {
    const order = orders.byId(orderId);
    if (!order || (order.status !== 'active' && !order.kitchen_pending)) fail(404, 'Order not found or already delivered');
    orderItems.markKitchenReady(orderId, kitchen.id, !!kitchen.is_main, new Date().toISOString());
    return orderItems.countNotReady(orderId) === 0;
  });
  if (allReady) return { order: deliver(orderId), delivered: true };
  return { order: orders.withItems(orderId), delivered: false };
}

module.exports = { markReady };
