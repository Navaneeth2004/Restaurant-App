'use strict';
/**
 * Closes a whole dining visit (every open round at the table) in one go.
 * Payment info is stored on ONE row (the one the bill was closed from); the visit also gets a short
 * invoice number the first time it is closed. If the client says which rounds the bill was built from (order_ids)
 * and a round was added meanwhile, the close is refused so nothing is charged that was not on the bill.
 * A payment taken while the phone was offline arrives later with `offline_at` (when the guest paid) and `expect_total` (the bill the guest saw):
 * if the bill is worth something else by then, it is refused (409 total_changed) instead of closing at a figure nobody agreed to.
 */
const ctx = require('../../db/context');
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { clip, isNum } = require('../../lib/input');
const { isGstin } = require('../../lib/gstin');
const { round2 } = require('../../lib/money');
const { billOf, liveAdjust, frozen } = require('../billing/bill-lines');
const orderItems = require('../../repositories/orders/order-items.repo');
const orders = require('../../repositories/orders/orders.repo');
const tables = require('../../repositories/catalog/tables.repo');
const settings = require('../../repositories/catalog/settings.repo');
const { isParcelId } = require('../../lib/ids');
const billEvents = require('./bill-events');
const signedIn = require('../staff/current');
const approvalRules = require('../catalog/approval-settings');
const shifts = require('../../repositories/shifts/shifts.repo');
const { clientTime } = require('../../lib/client-time');
const customers = require('../customers');

const METHODS = ['cash', 'upi', 'card', 'cheque', 'split'];
const MAX_AMOUNT = 10000000;

function amountField(v, label) {
  if (v === undefined || v === null) return undefined;
  if (!isNum(v) || v < 0 || v > MAX_AMOUNT) fail(400, `${label} is not valid.`);
  return round2(v);
}

/** `allowAccount`: closing a bill may put it on a customer's account; a missed bill or an edit may not. */
function paymentFields(body, allowAccount = false) {
  const details = body.payment_details ? JSON.stringify(body.payment_details) : null;
  if (details && details.length > 5000) fail(400, 'payment_details is too large.');
  const method = clip(body.payment_method, 30).toLowerCase() || 'cash';
  if (!METHODS.includes(method) && !(allowAccount && method === 'account')) fail(400, 'Unknown payment method.');
  const gstin = clip(body.customer_gstin, 20).toUpperCase();
  if (gstin && !isGstin(gstin)) fail(400, 'That customer GSTIN is not valid.');
  return {
    method, details,
    change: amountField(body.change_amount, 'The change') ?? 0,
    paid: amountField(body.amount_paid, 'The amount paid'),
    customerName: clip(body.customer_name, 80) || null,
    customerPhone: clip(body.customer_phone, 20) || null,
    customerGstin: gstin || null,
    orderType: body.order_type === 'parcel' ? 'parcel' : 'dine_in',
  };
}

/**
 * @param approvedBy the admin or supervisor who approved putting this bill on a customer's account (the route checked their PIN)
 * @returns { tableId, alreadyClosed, closedIds, pendingOrders } (pendingOrders: paid parcel rounds the kitchen still has to hand over)
 */
function closeSession(orderId, body = {}, { approvedBy = null } = {}) {
  if (!orders.byId(orderId)) fail(404, 'Order not found');
  const pay = paymentFields(body, true);
  const onAccount = pay.method === 'account';
  if (approvalRules.read().requireShift && !shifts.current()) fail(409, 'Open a cash shift before closing bills.', { code: 'shift_required' });

  return tx(() => {
    const order = orders.byId(orderId);
    const open = orders.openInSession(order.table_id, order.session_id);
    if (!open.length) return { tableId: order.table_id, alreadyClosed: true, closedIds: [], pendingOrders: [] };

    if (Array.isArray(body.order_ids)) {
      const billed = new Set(body.order_ids.map(String));
      if (open.some(o => !billed.has(o.id))) {
        fail(409, "This table's order changed while you were billing. Close this screen and open the bill again.", { code: 'order_changed' });
      }
    }

    const taxPercent = settings.taxPercent();
    orderItems.attachTo(open);
    const bill = billOf(open, { rate: taxPercent, adjust: liveAdjust(open, pay.orderType) });
    const billTotal = bill.total;
    const comp = !!bill.comp;                       // complimentary: nothing to pay, no invoice number
    if (isNum(body.expect_total) && !comp && Math.abs(billTotal - body.expect_total) > 0.009) {
      fail(409, `The bill is now ${billTotal.toFixed(2)}, not the ${round2(body.expect_total).toFixed(2)} the guest was shown. Check it and bill again.`, { code: 'total_changed', total: billTotal });
    }
    const amountPaid = comp ? 0 : (pay.paid !== undefined ? pay.paid : (onAccount ? 0 : billTotal));
    let customer = null;
    let owed = 0;
    if (onAccount) {
      if (comp) fail(400, 'A complimentary bill has nothing to put on account.');
      if (amountPaid > billTotal + 0.009) fail(400, 'The guest cannot pay more than the bill when the rest goes on account.');
      owed = round2(billTotal - amountPaid);
      if (owed < 0.01) fail(400, 'Nothing is left to put on account. Choose how the guest paid.');
      customer = customers.forBill(body.customer_id, owed);
    }

    const parcel = isParcelId(order.table_id);
    if (parcel) orders.holdInKitchen(order.table_id, order.session_id);
    orders.closeSession(order.table_id, order.session_id, {
      customerName: pay.customerName || (customer && customer.name) || null, customerPhone: pay.customerPhone || (customer && customer.phone) || null, customerGstin: pay.customerGstin,
      orderType: pay.orderType, taxPercent, closedAt: new Date().toISOString(), closedBy: signedIn.name(),
    });
    orders.setPaymentOnClose(orderId, { method: comp ? 'complimentary' : pay.method, details: comp ? null : pay.details, change: comp ? 0 : pay.change, amountPaid });
    if (!comp && !orders.sessionHasInvoice(order.table_id, order.session_id)) orders.setInvoiceNo(orderId, orders.nextInvoiceNo());
    if (customer) {
      customers.addSale(customer, { owed, orderId, invoiceNo: orders.byId(orderId).invoice_no, approvedBy });
      billEvents.record('on_account', order, { approvedBy, detail: { customer: customer.name, owed, total: billTotal, paid: amountPaid } });
    }
    if (bill.discount > 0 || bill.chargeLines.length || comp || bill.roundTo > 0) {
      orders.writeAdjust(orderId, order.table_id, order.session_id, JSON.stringify(frozen(bill)), round2(bill.charges - bill.discount));
    }
    // less money taken than the bill says (a discount, a mistake, or cash kept back): the owner sees it in the bill log
    if (!comp && !onAccount && amountPaid < billTotal - 0.01) billEvents.record('short_paid', order, { detail: { total: billTotal, paid: amountPaid, method: pay.method } });
    const paidAt = clientTime(body.offline_at);
    if (paidAt) billEvents.record('offline_close', order, { detail: { paid_at: paidAt, total: billTotal, ...(ctx.get().afterLock ? { after_lock: true } : {}) } });
    tables.setStatus(order.table_id, 'empty');
    const pendingOrders = parcel ? open.filter(o => o.status === 'active').map(o => orders.withItems(o.id)) : [];
    return { tableId: order.table_id, alreadyClosed: false, closedIds: open.map(o => o.id), pendingOrders };
  });
}

module.exports = { closeSession, paymentFields, METHODS };
