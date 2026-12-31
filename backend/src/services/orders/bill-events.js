'use strict';
/** The permanent log of what happens to bills. Nothing here can be edited or deleted from the app. */
const { parseJson } = require('../../lib/json');
const events = require('../../repositories/orders/bill-events.repo');
const orders = require('../../repositories/orders/orders.repo');

const signedIn = require('../staff/current');
const leakGuard = require('./leak-guard');

/**
 * @param kind   print | reprint | edit | delete | late_entry | cancel | cancel_after_print | short_paid | discount | charges_waived | complimentary
 * @param order  any order row of the visit (table_id, session_id, id)
 * @param extra  { by (default: the signed-in staff member), approvedBy, reason, detail (figures), invoiceNo (when the rows are about to go) }
 */
function record(kind, order, { by, approvedBy, reason, detail, invoiceNo } = {}) {
  events.insert({
    at: new Date().toISOString(), kind, tableId: order.table_id, tableLabel: events.tableLabel(order.table_id),
    sessionId: order.session_id ?? null, orderId: order.id,
    invoiceNo: invoiceNo !== undefined ? invoiceNo : (order.session_id ? orders.invoiceNoOfSession(order.table_id, order.session_id) : order.invoice_no ?? null),
    by: by ?? signedIn.name(), approvedBy: approvedBy ?? null, reason: reason ?? null, detail: detail ? JSON.stringify(detail) : null,
  });
  leakGuard.check(kind, order, { by: by ?? signedIn.name(), approvedBy, reason, detail, tableLabel: events.tableLabel(order.table_id) });
}

const present = (r) => ({ ...r, detail: parseJson(r.detail, null) });
const list = (limit) => events.list(limit).map(present);
const forOrder = (orderId) => { const o = orders.byId(orderId); return o ? events.forVisit(o).map(present) : []; };

module.exports = { record, list, forOrder };
