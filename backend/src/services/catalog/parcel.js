'use strict';
/** Parcel (takeaway) slots are special tables with ids P1, P2 ... The number is what the customer is given. */
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const { isParcelId, newKioskToken } = require('../../lib/ids');
const tables = require('../../repositories/catalog/tables.repo');
const orders = require('../../repositories/orders/orders.repo');

const MAX_ACTIVE_SLOTS = 50;

/** One more than the highest parcel number ever made (archived slots count), so the numbers only go up: P4, then P5. */
function nextParcelId() {
  const highest = tables.parcelIds().reduce((max, id) => Math.max(max, Number(id.slice(1)) || 0), 0);
  return `P${highest + 1}`;
}

function createSlot(rid, { customer_name, customer_phone } = {}, { ignoreLimit = false } = {}) {
  if (!ignoreLimit && tables.listParcels().length >= MAX_ACTIVE_SLOTS) fail(403, 'Too many open parcel slots. Close or remove some first.');
  const id = nextParcelId();
  const name = clip(customer_name, 60);
  tables.insertParcel({
    id, label: name || `Parcel ${id.slice(1)}`, sortOrder: tables.maxSort() + 1,
    customerName: name || null, customerPhone: clip(customer_phone, 20) || null, token: newKioskToken(rid),
  });
  return tables.byId(id);
}

/** A parcel number for a sale that is already over ("Add missed bill"): the next token, made and put away at once, so it never shows as an open slot. */
function createClosedSlot(rid, { customer_name, customer_phone } = {}) {
  const slot = createSlot(rid, { customer_name, customer_phone }, { ignoreLimit: true });
  tables.archive(slot.id);
  return slot;
}

const listSlots = () => tables.listParcels();

/** Soft-delete so linked orders (reports, history) stay intact. */
function removeSlot(id) {
  if (!isParcelId(id)) fail(400, 'Not a parcel slot');
  if (orders.countOpenAtTable(id) > 0) fail(400, 'Cannot remove — this parcel has open orders. Close the bill first.');
  tables.archive(id);
  return { success: true };
}

module.exports = { createSlot, createClosedSlot, listSlots, removeSlot };
