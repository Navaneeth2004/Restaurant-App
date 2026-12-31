'use strict';
/**
 * Splits the bill of a table into several bills and closes them all in one step: four friends, each pays for their own food. Every bill
 * is a visit of its own, closed the normal way (own invoice number, own tax, own payment), so reports, GST and credit notes need
 * nothing new. A discount is shared in proportion to what each bill sells; percent charges are worked out on each bill, a fixed charge
 * (packing) goes on the first. Everything happens or nothing does. Rounds still in the kitchen must be served first. No parcels.
 */
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { allocate } = require('../../lib/bill-calc');
const { isParcelId } = require('../../lib/ids');
const orders = require('../../repositories/orders/orders.repo');
const orderItems = require('../../repositories/orders/order-items.repo');
const settings = require('../../repositories/catalog/settings.repo');
const { billOf, liveAdjust, summaryOf } = require('../billing/bill-lines');
const billEvents = require('./bill-events');
const { closeSession } = require('./close-session');
const { assign, carve } = require('./split-lines');

const MAX_PARTS = 10;
const PAY_FIELDS = ['payment_method', 'payment_details', 'amount_paid', 'change_amount', 'customer_name', 'customer_phone', 'customer_gstin', 'customer_id'];

/** The discount and charges each bill carries before it is closed (closing then works them out and stores them). */
function adjustFor(adjust, bill, sessions) {
  const shares = bill.discount > 0 ? allocate(bill.discount, sessions.map(s => Math.round(s.subtotal * 100))) : [];
  const d = adjust.discount;
  return sessions.map((s, k) => ({
    discount: shares[k] > 0 ? { type: 'amount', value: shares[k], amount: shares[k], reason: d && d.reason, by: d && d.by, approved_by: d && d.approved_by } : null,
    charges: adjust.charges.filter(c => k === 0 || c.type === 'percent'),
    charges_off: adjust.charges_off,
  }));
}

/**
 * @param approvedBy the admin or supervisor who approved putting a part on a customer's account (the route checked their PIN)
 * @returns { tableId, parts: [{ order_id, invoice_no, total, payment_method, bill, orders }], closedIds, removedIds }
 *   (`bill` and `orders` = the closed bill with its items, so the app can print it straight away)
 */
function splitClose(orderId, body = {}, { approvedBy = null } = {}) {
  const wanted = Array.isArray(body.parts) ? body.parts : [];
  if (wanted.length < 2 || wanted.length > MAX_PARTS) fail(400, `A bill is split into 2 to ${MAX_PARTS} bills.`);
  return tx(() => {
    const order = orders.byId(orderId);
    if (!order) fail(404, 'Order not found');
    if (isParcelId(order.table_id)) fail(400, 'A parcel cannot be split.');
    const open = orders.openInSession(order.table_id, order.session_id);
    if (!open.length) fail(409, 'This table was already billed.', { code: 'already_closed' });
    if (Array.isArray(body.order_ids) && open.some(o => !body.order_ids.map(String).includes(o.id))) fail(409, "This table's order changed while you were billing. Close this screen and open the bill again.", { code: 'order_changed' });
    if (open.some(o => o.status === 'active')) fail(409, 'Some food is still in the kitchen. Mark it served before splitting the bill.', { code: 'not_served' });

    const rows = open.map(o => orders.byId(o.id));
    orderItems.attachTo(rows);
    const orderType = body.order_type === 'parcel' ? 'parcel' : 'dine_in';
    const adjust = liveAdjust(rows, orderType);
    if (adjust.comp) fail(400, 'A complimentary bill cannot be split.');
    const bill = billOf(rows, { rate: settings.taxPercent(), adjust });
    const lines = assign(wanted, rows.flatMap(r => r.items));

    const { sessions, removedIds } = carve(rows, lines, new Date().toISOString());
    const adjusts = adjustFor(adjust, bill, sessions);
    sessions.forEach((s, k) => orders.writeAdjust(s.rowId, order.table_id, s.sessionId, JSON.stringify(adjusts[k]), 0));

    const parts = sessions.map((s, k) => {
      const pay = Object.fromEntries(PAY_FIELDS.filter(f => wanted[k][f] !== undefined).map(f => [f, wanted[k][f]]));
      closeSession(s.rowId, { ...pay, order_type: orderType }, { approvedBy });
      const closed = orders.closedInSession(order.table_id, s.sessionId);
      orderItems.attachTo(closed);
      const bill = summaryOf(billOf(closed, { rate: closed[0].tax_percent_snapshot ?? settings.taxPercent() }));
      return { order_id: s.rowId, invoice_no: orders.byId(s.rowId).invoice_no, total: bill.total, payment_method: orders.byId(s.rowId).payment_method, bill, orders: closed };
    });
    billEvents.record('split', orders.byId(sessions[0].rowId), { detail: { bills: parts.map(p => ({ invoice_no: p.invoice_no, total: p.total })), was: bill.total } });
    return { tableId: order.table_id, parts, closedIds: parts.map(p => p.order_id), removedIds };
  });
}

module.exports = { splitClose };
