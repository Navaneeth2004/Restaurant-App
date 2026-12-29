'use strict';
/**
 * Which tickets a kitchen prints. A kitchen can use printed tickets or not (admin), and within that each kind of ticket can be
 * switched off from the kitchen's own Alerts bar. With one kitchen (or none) the kinds are kept in the settings (`kot_off`).
 */
const { fail } = require('../../lib/http');
const settings = require('../../repositories/catalog/settings.repo');
const kitchens = require('../../repositories/catalog/kitchens.repo');

const KINDS = ['new', 'added', 'cancelled', 'moved'];

function requireKitchen(id) {
  const kitchen = id === null ? null : kitchens.byId(id);
  if (id !== null && !kitchen) fail(404, 'Kitchen not found');
  return kitchen;
}

const switchedOff = (kitchen) => String(kitchen ? kitchen.kot_off : settings.get('kot_off') || '').split(',').filter(Boolean);

/** @returns { new, added, cancelled, moved } true = this kind of ticket is printed */
const rulesFor = (kitchenId) => {
  const off = switchedOff(requireKitchen(kitchenId));
  return Object.fromEntries(KINDS.map(k => [k, !off.includes(k)]));
};

function setRule(kitchenId, kind, on) {
  if (!KINDS.includes(kind)) fail(400, 'Unknown ticket kind.');
  const kitchen = requireKitchen(kitchenId);
  const off = new Set(switchedOff(kitchen));
  if (on === true) off.delete(kind); else off.add(kind);
  const csv = KINDS.filter(k => off.has(k)).join(',');
  if (kitchen) kitchens.setKotOff(kitchen.id, csv); else settings.set('kot_off', csv);
}

/** Does this kitchen use printed tickets? (the global output must also include them) */
const usesKot = (kitchenId) => { const k = kitchenId === null ? null : kitchens.byId(kitchenId); return !k || k.kot_enabled === 1; };

const prints = (kitchenId, kind) => usesKot(kitchenId) && rulesFor(kitchenId)[kind] === true;

function setKitchenKot(id, enabled) {
  requireKitchen(id);
  kitchens.setKot(id, enabled === true);
}

module.exports = { rulesFor, setRule, prints, setKitchenKot };
