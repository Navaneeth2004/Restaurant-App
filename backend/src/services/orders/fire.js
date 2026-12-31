'use strict';
/** Fire: the waiter releases lines that were held, so the kitchen starts them (their ticket prints now). */
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const orders = require('../../repositories/orders/orders.repo');
const orderItems = require('../../repositories/orders/order-items.repo');
const kot = require('../print/kot');

/**
 * @param itemIds the held lines to fire; nothing = every held line of the round
 * @returns { order, fired } the order as it is now and the lines that were fired
 */
function fire(orderId, itemIds) {
  const wanted = Array.isArray(itemIds) && itemIds.length ? itemIds.map(Number) : null;
  const result = tx(() => {
    const order = orders.byId(orderId);
    if (!order || order.status !== 'active') fail(404, 'Order not found or already served');
    const held = orderItems.heldOf(orderId, wanted);
    if (!held.length) fail(409, 'Nothing is being held in this order.');
    const at = new Date().toISOString();
    for (const line of held) orderItems.fire(line.id, at);
    return { order: orders.withItems(orderId), fired: held };
  });
  kot.afterFire(result.order.table_id, result.fired);
  return result;
}

module.exports = { fire };
