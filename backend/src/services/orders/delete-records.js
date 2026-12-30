'use strict';
/** Permanently removes CLOSED visits from history. A summary (with the reason) stays in the Deleted list and the bill log for ever (admin PIN checked by the caller). */
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const { round2 } = require('../../lib/money');
const { billOf } = require('../billing/bill-lines');
const orders = require('../../repositories/orders/orders.repo');
const orderItems = require('../../repositories/orders/order-items.repo');
const deleted = require('../../repositories/orders/deleted-records.repo');
const settings = require('../../repositories/catalog/settings.repo');
const billEvents = require('./bill-events');

const MAX_IDS = 50;
const MIN_REASON = 3;

/** Groups the requested closed orders by visit (a visit = table + session). */
const parseAddons = (raw) => { try { return raw ? JSON.parse(raw) : []; } catch (_) { return []; } };

function groupVisits(orderIds) {
  const groups = new Map();
  for (const id of orderIds) {
    const o = orders.byId(String(id));
    if (!o || o.status !== 'closed') continue;
    const key = o.session_id ? `${o.table_id}|${o.session_id}` : `single|${o.id}`;
    if (!groups.has(key)) groups.set(key, o.session_id ? orders.closedInSession(o.table_id, o.session_id) : [o]);
  }
  return [...groups.values()].filter(g => g.length);
}

function mergeItems(visit) {
  const merged = new Map();
  for (const o of visit) {
    for (const it of orderItems.forOrder(o.id)) {
      const key = `${it.name}||${it.note || ''}||${it.price}||${it.addons_json || ''}`;
      const ex = merged.get(key);
      if (ex) ex.quantity += it.quantity;
      else merged.set(key, { name: it.name, price: it.price, quantity: it.quantity, note: it.note || '', addons: parseAddons(it.addons_json), unit: it.unit || null });
    }
  }
  return [...merged.values()];
}

function logVisit(visit, adminName, reason, now) {
  const first = visit[0];
  const subtotal = round2(visit.reduce((s, o) => s + (o.total || 0), 0));
  const snap = visit.find(o => typeof o.tax_percent_snapshot === 'number');
  const rate = snap ? snap.tax_percent_snapshot : settings.taxPercent();
  const billTotal = billOf(visit.map(o => ({ ...o, items: orderItems.forOrder(o.id) })), { rate }).total;
  const newestFirst = [...visit].reverse();
  const paid = newestFirst.find(o => o.amount_paid != null);
  const payer = newestFirst.find(o => o.payment_method);
  const pick = (f) => (visit.find(o => o[f]) || {})[f] || null;
  const editedAt = visit.map(o => o.edited_at).filter(Boolean).sort().pop() || null;
  const invoice = visit.find(o => o.invoice_no);

  deleted.insert({
    deletedAt: now, deletedBy: adminName, tableId: first.table_id,
    tableLabel: deleted.tableLabel(first.table_id) || first.table_id,
    visitAt: first.created_at, orderCount: visit.length, subtotal, billTotal,
    amountPaid: paid ? paid.amount_paid : null, paymentMethod: payer ? payer.payment_method : null,
    orderType: pick('order_type'), customerName: pick('customer_name'), customerPhone: pick('customer_phone'),
    customerGstin: pick('customer_gstin'), wasEdited: editedAt ? 1 : 0, editedAt,
    itemsJson: JSON.stringify(mergeItems(visit)), invoiceNo: invoice ? invoice.invoice_no : null, reason,
  });
  billEvents.record('delete', first, { by: adminName, reason, invoiceNo: invoice ? invoice.invoice_no : null, detail: { bill_total: billTotal, paid: paid ? paid.amount_paid : null, items: mergeItems(visit).length } });
}

/** @returns ids of the deleted order rows */
function deleteClosedVisits(orderIds, adminName, reasonText) {
  if (!Array.isArray(orderIds) || !orderIds.length) fail(400, 'order_ids required');
  const reason = clip(reasonText, 200);
  if (reason.length < MIN_REASON) fail(400, 'Type the reason for deleting.');
  if (orderIds.length > MAX_IDS) fail(400, `At most ${MAX_IDS} orders can be deleted at once.`);

  return tx(() => {
    const now = new Date().toISOString();
    const removed = [];
    for (const visit of groupVisits(orderIds)) {
      logVisit(visit, adminName, reason, now);
      for (const o of visit) { orderItems.removeForOrder(o.id); orders.deleteById(o.id); removed.push(o.id); }
    }
    return removed;
  });
}

const listDeleted = (limit = 500) => deleted.list(limit).map((r) => {
  let items = [];
  try { items = JSON.parse(r.items_json || '[]'); } catch (_) { /* keep [] */ }
  const out = { ...r, items };
  delete out.items_json;
  return out;
});

module.exports = { deleteClosedVisits, listDeleted };
