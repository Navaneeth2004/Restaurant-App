'use strict';
/**
 * Discount, waiving the restaurant's charges, and complimentary bills. Every one of them changes what the guest pays, so each needs
 * the PIN of an admin or a supervisor and a reason and is written to the bill log, with who asked and who approved. A supervisor is held to the
 * owner's limits (services/staff/approvals.js).
 * It is saved on the open visit and is worked out into rupees when the bill is closed (services/billing/bill-lines.js).
 */
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { clip, isNum } = require('../../lib/input');
const orders = require('../../repositories/orders/orders.repo');
const orderItems = require('../../repositories/orders/order-items.repo');
const settings = require('../../repositories/catalog/settings.repo');
const approvals = require('../staff/approvals');
const { billOf, adjustOf, liveAdjust, summaryOf } = require('../billing/bill-lines');
const billEvents = require('./bill-events');

const MIN_REASON = 3;
const COMP_CATEGORIES = ['owner', 'staff_meal', 'guest_recovery', 'promotion', 'other'];

function openVisit(orderId) {
  const order = orders.byId(orderId);
  if (!order) fail(404, 'Order not found');
  if (order.status === 'closed') fail(400, 'This bill is already closed.');
  const rows = orderItems.attachTo(orders.openInSession(order.table_id, order.session_id));
  return { order, rows };
}

/** The bill as it stands now, with the discount and charges worked out. `orderType` ('dine_in' | 'parcel') decides which charges apply; it defaults to the visit's own. */
function quote(orderId, orderType) {
  const { rows } = openVisit(orderId);
  const adjust = liveAdjust(rows, orderType === 'parcel' || orderType === 'dine_in' ? orderType : undefined);
  const bill = billOf(rows, { rate: settings.taxPercent(), adjust });
  return { ...summaryOf(bill), charges_waived: !!adjustOf(rows).charges_off };
}

/** What the PIN must be allowed to approve: removing something is open to any approver; setting a discount is checked against the supervisor's limit. */
function approvalsNeeded(orderId, body, clearing) {
  if (clearing) return { action: 'remove' };
  const needs = [];
  if (body.discount) {
    const { rows } = openVisit(orderId);
    const subtotal = billOf(rows, { rate: settings.taxPercent() }).subtotal;
    const value = Number(body.discount.value);
    needs.push({ action: 'discount', percent: body.discount.type === 'percent' ? value : subtotal > 0 ? (value / subtotal) * 100 : 100 });
  }
  if (body.complimentary) needs.push({ action: 'complimentary' });
  if (body.waive_charges) needs.push({ action: 'charges' });
  return needs;
}

function parseDiscount(d, reason, by) {
  const type = d.type === 'percent' ? 'percent' : d.type === 'amount' ? 'amount' : null;
  const value = Number(d.value);
  if (!type || !isNum(value) || value <= 0) fail(400, 'Enter the discount as a percent or an amount.');
  if (type === 'percent' && value > 100) fail(400, 'A discount cannot be more than 100%.');
  if (value > 10000000) fail(400, 'That discount is too large.');
  return { type, value: Math.round(value * 100) / 100, reason, by, approved_by: by };
}

/** @param body { pin, reason, discount?: {type,value}|null, waive_charges?: bool, complimentary?: {category}|null, order_type? } @returns quote */
async function apply(orderId, body = {}, orderType) {
  const reason = clip(body.reason, 200);
  const clearing = body.discount === null || body.complimentary === null || body.waive_charges === false;
  if (!body.pin) fail(403, 'Enter the PIN of an admin or a supervisor.', { code: 'admin_pin_required' });
  const admin = await approvals.approver(body.pin, approvalsNeeded(orderId, body, clearing));
  if (!clearing && reason.length < MIN_REASON) fail(400, 'Type the reason.');

  tx(() => {
    const { order, rows } = openVisit(orderId);
    const next = adjustOf(rows);
    const stored = { discount: next.discount, charges_off: next.charges_off, comp: next.comp };
    const events = [];
    if ('discount' in body) {
      stored.discount = body.discount === null ? null : parseDiscount(body.discount, reason, admin.name);
      events.push(['discount', stored.discount ? { type: stored.discount.type, value: stored.discount.value } : { removed: true }]);
    }
    if ('waive_charges' in body) {
      stored.charges_off = !!body.waive_charges;
      events.push(['charges_waived', { waived: stored.charges_off }]);
    }
    if ('complimentary' in body) {
      if (body.complimentary === null) stored.comp = null;
      else {
        const category = String(body.complimentary.category || '');
        if (!COMP_CATEGORIES.includes(category)) fail(400, 'Choose why the bill is complimentary.');
        stored.comp = { category, reason, by: admin.name };
      }
      events.push(['complimentary', stored.comp ? { category: stored.comp.category } : { removed: true }]);
    }
    const empty = !stored.discount && !stored.charges_off && !stored.comp;
    orders.setAdjust(order.table_id, order.session_id, empty ? null : JSON.stringify(stored));
    // the figures in rupees, for the control report; `by` stays the person who was signed in and asked, `approved_by` is who gave the PIN
    const after = events.length ? quote(orderId, orderType) : null;
    for (const [kind, detail] of events) {
      if (kind === 'discount' && detail.type) detail.amount = after.discount;
      if (kind === 'complimentary' && detail.category) detail.value = after.subtotal;
      billEvents.record(kind, order, { approvedBy: admin.name, reason: reason || null, detail });
    }
  });
  return quote(orderId, orderType);
}

module.exports = { apply, quote, COMP_CATEGORIES };
