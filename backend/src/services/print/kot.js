'use strict';
/**
 * Makes the kitchen order tickets (KOT). A ticket is made only when the restaurant's kitchen output includes printing
 * (settings kitchen_output = kot or both), the kitchen uses tickets and that kind of ticket is switched on for it. Each kitchen gets its own ticket with only its
 * own items. A ticket is a snapshot of the moment, so it never changes afterwards. Making tickets never changes an order.
 */
const bus = require('../../realtime/bus');
const ctx = require('../../db/context');
const { isParcelId } = require('../../lib/ids');
const settings = require('../../repositories/catalog/settings.repo');
const kitchens = require('../../repositories/catalog/kitchens.repo');
const tables = require('../../repositories/catalog/tables.repo');
const jobs = require('../../repositories/orders/print-jobs.repo');
const rules = require('./rules');

const KEEP_PRINTED_MS = 3 * 86400000;

const outputPrints = () => ['kot', 'both'].includes(settings.get('kitchen_output'));

/** One ticket per kitchen. With one kitchen (or none) there is no split: the ticket is for the only printer. */
function groupByKitchen(items) {
  const all = kitchens.list();
  const main = all.find(k => k.is_main);
  const groups = new Map();
  for (const item of items) {
    const key = all.length > 1 ? (item.kitchen_id ?? (main ? main.id : null)) : null;
    groups.set(key, [...(groups.get(key) || []), item]);
  }
  return groups;
}

/** One line of the ticket: a weighed item shows its unit, and the chosen add-ons go in front of the note (the printer needs no change). */
function ticketLine(i) {
  let addons = [];
  try { addons = i.addons_json ? JSON.parse(i.addons_json) : []; } catch (_) { addons = []; }
  const note = [...addons.map(a => `+ ${a.name}`), i.note || ''].filter(Boolean).join(' · ');
  return { name: i.unit ? `${i.name} (${i.unit})` : i.name, quantity: i.quantity, note };
}

/** @returns ids of the tickets made (none when printing is off for this kind) */
function make(kind, tableId, items, extra = {}) {
  if (!items.length || !outputPrints()) return [];
  const table = tables.byId(tableId);
  const parcel = isParcelId(tableId);
  const label = table && !parcel ? table.label : tableId;
  const now = new Date().toISOString();
  jobs.purgePrintedBefore(new Date(Date.now() - KEEP_PRINTED_MS).toISOString());
  return [...groupByKitchen(items)].filter(([kitchenId]) => rules.prints(kitchenId, kind)).map(([kitchenId, lines]) => {
    const payload = {
      kind, table: label, table_id: tableId, parcel, at: now, ...extra,
      items: lines.map(ticketLine),
    };
    const id = jobs.insert({ kind, kitchenId, payload, now });
    bus.emit(ctx.restaurantId(), 'print_job', { id, kitchenId });
    return id;
  });
}

/** A round was sent: a NEW order ticket, or an ADD-ON ticket with only the added items. @param result of submitOrder */
const afterSubmit = ({ order, isNew, additions }) => make(isNew ? 'new' : 'added', order.table_id, additions);

/** Held lines were fired: a ticket with only those lines, marked "start now". */
const afterFire = (tableId, items) => make('added', tableId, items, { fired: true });

/** An item or a round was cancelled. A round the kitchen already delivered is not the kitchen's business any more. */
const afterCancel = (tableId, orderStatus, items) => (orderStatus === 'active' ? make('cancelled', tableId, items) : []);

/** A visit moved or merged: tell the kitchen about the rounds it is still making. @param result of moveTable */
function afterMove({ mode, from, to, orders }) {
  const items = orders.filter(o => o.status === 'active').flatMap(o => o.items);
  return make('moved', to.id, items, { from: from.label, mode });
}

module.exports = { afterSubmit, afterFire, afterCancel, afterMove };
