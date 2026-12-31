'use strict';
/**
 * "Add missed bill": a sale that was never rung up is added afterwards as a NEW bill. It gets today's date and the next invoice
 * number (numbers and dates always run in step); the day it really happened is only a note. It is marked "Late entry", needs the
 * admin PIN and a reason, and goes into the bill log. It does not touch tables, the kitchen, portion counts or ingredient stock.
 * The sale already happened, so an item that is switched off or sold out now is still accepted. A parcel needs no table: it gets the next token.
 */
const { v4: uuidv4 } = require('uuid');
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { clip, dateOrNull } = require('../../lib/input');
const { billOf } = require('../billing/bill-lines');
const orders = require('../../repositories/orders/orders.repo');
const orderItems = require('../../repositories/orders/order-items.repo');
const tables = require('../../repositories/catalog/tables.repo');
const settings = require('../../repositories/catalog/settings.repo');
const parcel = require('../catalog/parcel');
const { round2 } = require('../../lib/money');
const { normalizeItems } = require('./order-input');
const priceLists = require('../catalog/price-lists');
const { paymentFields } = require('./close-session');
const billEvents = require('./bill-events');

const MIN_REASON = 3;

/** @returns { id, invoice_no, total } */
function addLateBill(body = {}, adminName = null, restaurantId = null) {
  const reason = clip(body.reason, 200);
  if (reason.length < MIN_REASON) fail(400, 'Type why this bill was missed.');
  const isParcel = body.order_type === 'parcel';
  const table = body.table_id || !isParcel ? tables.byId(String(body.table_id || '')) : null;
  if (!table && !isParcel) fail(404, 'Choose the table the sale was made at.');
  if (body.table_id && !table) fail(404, 'That table does not exist.');
  const saleDate = body.sale_date ? dateOrNull(body.sale_date) : null;
  if (body.sale_date && !saleDate) fail(400, 'The sale date is not valid.');
  // a missed bill is priced like the sale would have been: on the price list of its table (or the parcel list)
  const lines = normalizeItems(body.items, { authoritative: true, historical: true, listId: priceLists.listFor(table && table.id, isParcel ? 'parcel' : 'dine_in') });
  const pay = paymentFields(body);

  return tx(() => {
    const slot = table || parcel.createClosedSlot(restaurantId, body);
    const id = uuidv4();
    const taxPercent = settings.taxPercent();
    const at = new Date().toISOString();
    orders.insertLate({
      id, tableId: slot.id, sessionId: uuidv4(), at, orderType: pay.orderType, customerName: pay.customerName, customerPhone: pay.customerPhone,
      customerGstin: pay.customerGstin, taxPercent, by: adminName, lateNote: JSON.stringify({ reason, sale_date: saleDate }),
    });
    for (const line of lines) orderItems.insert(id, line);
    orders.recalcTotal(id);
    const total = billOf([{ ...orders.byId(id), items: orderItems.forOrder(id) }], { rate: taxPercent }).total;
    if (pay.method === 'split') {
      const parts = JSON.parse(pay.details || '[]');
      const sum = Array.isArray(parts) ? round2(parts.reduce((s, p) => s + (Number(p && p.amount) || 0), 0)) : 0;
      if (Math.abs(sum - total) > 0.01) fail(400, `The split amounts add up to ${sum} but the bill is ${total}.`);
    }
    orders.setPaymentOnClose(id, { method: pay.method, details: pay.details, change: pay.change, amountPaid: pay.paid !== undefined ? pay.paid : total });
    const invoiceNo = orders.nextInvoiceNo();
    orders.setInvoiceNo(id, invoiceNo);
    billEvents.record('late_entry', orders.byId(id), { by: adminName, reason, detail: { total, sale_date: saleDate, items: lines.length } });
    return { id, invoice_no: invoiceNo, total };
  });
}

module.exports = { addLateBill };
