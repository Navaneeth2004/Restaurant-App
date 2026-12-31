'use strict';
/**
 * Credit notes: a refund AFTER a bill was closed. An admin (or a supervisor, for up to the owner's discount limit of the bill) approves
 * with a PIN and a reason; the note gets the next number of its own series (CN-000001...), points at the invoice it corrects, and is
 * written to the bill log. A bill is never edited or removed by it. Complimentary bills (no invoice) cannot be credited.
 */
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const { parseJson } = require('../../lib/json');
const { round2 } = require('../../lib/money');
const orders = require('../../repositories/orders/orders.repo');
const orderItems = require('../../repositories/orders/order-items.repo');
const notes = require('../../repositories/orders/credit-notes.repo');
const settings = require('../../repositories/catalog/settings.repo');
const { adjustOf } = require('../billing/bill-lines');
const approvals = require('../staff/approvals');
const billEvents = require('../orders/bill-events');
const billEventsRepo = require('../../repositories/orders/bill-events.repo');
const signedIn = require('../staff/current');
const { METHODS } = require('../orders/close-session');
const { remainingBill, difference } = require('./credit-calc');

const MIN_REASON = 3;
const label = (n) => `CN-${String(n).padStart(6, '0')}`;
const visitKeyOf = (o) => (o.session_id ? `${o.table_id}|${o.session_id}` : `single|${o.id}`);

const present = (n) => ({ ...n, label: label(n.note_no), lines: parseJson(n.lines_json, []), slabs: parseJson(n.slabs_json, []), lines_json: undefined, slabs_json: undefined });

/** The closed visit that holds this order, with its items. */
function visitOf(orderId) {
  const order = orders.byId(String(orderId));
  if (!order || order.status !== 'closed') fail(404, 'That bill was not found, or it is not closed.');
  const rows = order.session_id ? orders.closedInSession(order.table_id, order.session_id) : [order];
  orderItems.attachTo(rows);
  return { order, rows, key: visitKeyOf(order) };
}

/** Map(order item id -> quantity already refunded) over the notes of a visit. */
function refundedOf(list) {
  const map = new Map();
  for (const n of list) for (const l of parseJson(n.lines_json, [])) map.set(l.item_id, round2((map.get(l.item_id) || 0) + l.quantity));
  return map;
}

const rateOf = (rows) => { const snap = rows.find(o => typeof o.tax_percent_snapshot === 'number'); return snap ? snap.tax_percent_snapshot : settings.taxPercent(); };

/** What the History screen needs: the bill's lines with how much of each is still refundable, and the notes already issued. */
function forOrder(orderId) {
  const { rows, key } = visitOf(orderId);
  const list = notes.forVisit(key);
  const refunded = refundedOf(list);
  const items = rows.flatMap(o => o.items).map(it => ({
    id: it.id, name: it.name, price: it.price, quantity: it.quantity, unit: it.unit || null, addons: parseJson(it.addons_json, []),
    refunded: refunded.get(it.id) || 0, left: round2(it.quantity - (refunded.get(it.id) || 0)),
  }));
  return { invoice_no: (rows.find(o => o.invoice_no) || {}).invoice_no ?? null, credit_allowed: !adjustOf(rows).comp && rows.some(o => o.invoice_no), items, notes: list.map(present) };
}

function chosenLines(body, rows, refunded) {
  const asked = new Map();
  for (const l of Array.isArray(body.items) ? body.items : []) {
    const q = Number(l && l.quantity);
    if (!(q > 0)) continue;
    asked.set(Number(l.item_id), round2((asked.get(Number(l.item_id)) || 0) + q));
  }
  if (!asked.size) fail(400, 'Choose what is being refunded.');
  const byId = new Map(rows.flatMap(o => o.items).map(it => [it.id, it]));
  return [...asked].map(([id, quantity]) => {
    const it = byId.get(id);
    if (!it) fail(400, 'One of those items is not on this bill.');
    if (quantity > round2(it.quantity - (refunded.get(id) || 0)) + 0.0000001) fail(400, `Only ${round2(it.quantity - (refunded.get(id) || 0))} of ${it.name} is left to refund.`);
    return { item_id: id, name: it.name, price: it.price, quantity, unit: it.unit || null };
  });
}

/** @returns the new credit note (throws 403 for a PIN that may not approve this, 400 for anything wrong with the request) */
async function issue(orderId, body = {}) {
  const reason = clip(body.reason, 200);
  if (reason.length < MIN_REASON) fail(400, 'Type the reason for the credit note.');
  const method = clip(body.refund_method, 30).toLowerCase();
  if (!METHODS.includes(method) || method === 'split') fail(400, 'Choose how the money was returned (cash, UPI, card or cheque).');
  const { order, rows, key } = visitOf(orderId);
  const invoice = rows.find(o => o.invoice_no);
  if (adjustOf(rows).comp || !invoice) fail(400, 'This bill has no invoice (it was complimentary), so it cannot have a credit note.');

  const refunded = refundedOf(notes.forVisit(key));
  const lines = chosenLines(body, rows, refunded);
  const rate = rateOf(rows);
  const next = new Map(refunded);
  for (const l of lines) next.set(l.item_id, round2((next.get(l.item_id) || 0) + l.quantity));
  const before = remainingBill(rows, rate, refunded), after = remainingBill(rows, rate, next);
  const credit = difference(before.bill, after.bill);
  if (credit.total <= 0) fail(400, 'Those items come to nothing to refund.');

  const who = await approvals.approver(body.pin, { action: 'credit', percent: before.original.total > 0 ? (credit.total / before.original.total) * 100 : 100 });
  const closed = rows.find(o => o.closed_at);
  return tx(() => {
    const createdAt = new Date().toISOString();
    const noteNo = notes.nextNo();
    notes.insert({
      noteNo, createdAt, visitKey: key, orderId: order.id, tableId: order.table_id, tableLabel: billEventsRepo.tableLabel(order.table_id),
      invoiceNo: invoice.invoice_no, invoiceAt: closed ? closed.closed_at : order.created_at,
      customerName: (rows.find(o => o.customer_name) || {}).customer_name || null, customerGstin: ((rows.find(o => o.customer_gstin) || {}).customer_gstin || '').trim().toUpperCase() || null,
      reason, refundMethod: method, byName: signedIn.name(), approvedBy: who.name,
      linesJson: JSON.stringify(lines), slabsJson: JSON.stringify(credit.slabs),
      subtotal: credit.subtotal, discount: credit.discount, charges: credit.charges, taxable: credit.taxable, nonGst: credit.nonGst,
      cgst: credit.cgst, sgst: credit.sgst, tax: credit.tax, total: credit.total,
    });
    billEvents.record('credit_note', order, { approvedBy: who.name, reason, invoiceNo: invoice.invoice_no, detail: { note_no: noteNo, label: label(noteNo), total: credit.total, refund_method: method } });
    return present(notes.byNo(noteNo));
  });
}

module.exports = { issue, forOrder, present, label };
