'use strict';
/** Validates the item lines of an order request. */
const { fail } = require('../../lib/http');
const { clip, isNum } = require('../../lib/input');
const { round2 } = require('../../lib/money');
const kitchens = require('../../repositories/catalog/kitchens.repo');
const menu = require('../../repositories/catalog/menu.repo');
const options = require('../../repositories/catalog/menu-options.repo');
const priceLists = require('../catalog/price-lists');

const MAX_LINES = 100;
const MAX_QTY = 999;

/**
 * Which kitchen makes a line. Staff may send a line to another kitchen than the menu's (`requested`); nothing or an
 * empty value keeps the menu's kitchen. null = the main kitchen.
 */
function kitchenFor(requested, row) {
  if (requested === undefined || requested === null || requested === '') return row.kitchen_id ?? null;
  const id = Number(requested);
  if (!Number.isInteger(id) || !kitchens.byId(id)) fail(400, 'Choose a valid kitchen.');
  return id;
}

const MAX_WEIGHT = 999.999;

/** A weighed item: up to 3 decimals (grams of a kg), more than 0. A counted item: a whole number. */
function quantityOf(raw, row) {
  if (row && row.sold_by === 'weight') {
    const w = Math.round(parseFloat(raw) * 1000) / 1000;
    if (!Number.isFinite(w) || w <= 0 || w > MAX_WEIGHT) fail(400, `Enter the weight of "${row.name}" between 0.001 and ${MAX_WEIGHT} ${row.unit || 'kg'}.`);
    return w;
  }
  const q = Number(raw);
  if (!Number.isInteger(q) || q < 1 || q > MAX_QTY) fail(400, `Quantity must be between 1 and ${MAX_QTY}.`);
  return q;
}

/** The portion chosen for the line (an item with portions needs one), or null. */
function variantOf(it, row, historical) {
  const variants = options.variantsOf(row.id).filter(v => historical || v.available);
  const id = it.variant_id === undefined || it.variant_id === null || it.variant_id === '' ? null : Number(it.variant_id);
  if (!variants.length) {
    if (id !== null) fail(400, `"${row.name}" has no portions.`);
    return null;
  }
  const v = variants.find(x => x.id === id);
  if (!v) fail(400, id === null ? `Choose a portion of "${row.name}".` : `That portion of "${row.name}" is not available.`);
  return v;
}

/** The add-ons chosen for the line, checked against the groups the item offers (required / one choice only). */
function addonsOf(it, row, historical) {
  const wanted = [...new Set((Array.isArray(it.addon_ids) ? it.addon_ids : []).map(Number))];
  const offered = options.groupIdsOf(row.id).map(gid => ({ group: options.groupById(gid), addons: options.addonsOf(gid) }));
  const chosen = [];
  for (const { group, addons } of offered) {
    const mine = addons.filter(a => wanted.includes(a.id));
    if (!historical && mine.some(a => !a.available)) fail(400, `An add-on of "${group.name}" is not available right now.`);
    if (group.required && !mine.length) fail(400, `Choose ${group.name} for "${row.name}".`);
    if (!group.multiple && mine.length > 1) fail(400, `Choose only one ${group.name} for "${row.name}".`);
    chosen.push(...mine);
  }
  if (wanted.some(id => !chosen.some(a => a.id === id))) fail(400, `An add-on is not offered with "${row.name}".`);
  return chosen.sort((a, b) => a.id - b.id);
}

/** An item whose price is typed when ordering: it must be more than 0 and within the limits the owner set (a lowest price, if there is one, and the highest). */
function openPrice(it, row) {
  const price = parseFloat(it.price);
  if (!isNum(price) || price <= 0) fail(400, `Enter the price of "${row.name}".`);
  if (row.open_min && round2(price) < row.open_min - 0.004) fail(400, `"${row.name}" must be at least ${row.open_min}.`);
  if (round2(price) > row.open_max + 0.004) fail(400, `"${row.name}" can be at most ${row.open_max}. Ask the admin to raise the limit.`);
  return round2(price);
}

/**
 * @param items          request body `items`
 * @param authoritative  true for customer (QR) orders: name, price AND kitchen are read from the menu, never from the client.
 *                       Staff orders must carry the menu's current price too (no silent discounts); the name comes from the menu.
 *                       The price is worked out HERE from the portion and add-ons chosen: base price + add-ons, or the typed price of an open item.
 * @param allowHold      true when the staff may hold lines for the kitchen (a line with `hold: true` is saved held: no ticket, not cooked until fired)
 * @param listId         the price list the table (or parcel) is on; an item it does not mention costs its normal price. null = the menu's prices.
 * @param historical     true for a sale that already happened ("Add missed bill"): it was sold when the item was on, so an item, portion or
 *                       add-on that is switched off or sold out NOW is still accepted. Prices still come from the menu.
 * @returns [{ menu_item_id, name, price, quantity, note, kitchen_id, variant_id, addons_json, tax_percent, tax_mode, unit, portion_factor }]
 *          (kitchen_id null = the main kitchen; `price` is the price of ONE unit with its add-ons)
 */
function normalizeItems(items, { authoritative = false, historical = false, listId = null, allowHold = false } = {}) {
  if (!Array.isArray(items) || !items.length) fail(400, 'items required');
  if (items.length > MAX_LINES) fail(400, `An order can have at most ${MAX_LINES} lines.`);

  return items.map((it) => {
    const menuItemId = Number(it && it.menu_item_id);
    if (!Number.isInteger(menuItemId) || menuItemId < 1) fail(400, 'Each item needs a valid menu_item_id.');
    const note = clip(it.note, 200);
    const row = menu.rawById(menuItemId);
    const quantity = quantityOf(it && it.quantity, row);

    if (authoritative && !historical && (!row || !row.available)) fail(400, `${row ? `"${row.name}"` : 'An item'} is not available right now.`);
    if (!row) fail(400, 'An item on this order is no longer on the menu. Refresh the menu and try again.');
    if (authoritative && !historical && row.sold_by === 'weight') fail(400, `"${row.name}" is sold by weight and cannot be ordered here. Ask the staff.`);
    if (authoritative && !historical && row.open_max !== null && row.open_max !== undefined) fail(400, `"${row.name}" cannot be ordered here. Ask the staff.`);

    let price, name = row.name, variant = null, addons = [];
    if (row.open_max !== null && row.open_max !== undefined) {
      price = openPrice(it, row);
    } else {
      variant = variantOf(it, row, historical);
      addons = addonsOf(it, row, historical).map(a => ({ ...a, price: priceLists.addonPriceOn(listId, a) }));
      if (variant) name = `${row.name} (${variant.name})`;
      const listed = priceLists.priceOn(listId, row.id, variant ? variant.id : 0);
      price = round2((listed ?? (variant ? variant.price : row.price)) + addons.reduce((s, a) => s + a.price, 0));
      if (!authoritative) {
        const given = parseFloat(it.price);
        if (!isNum(given) || given < 0) fail(400, 'Each item needs a valid price.');
        if (Math.abs(round2(given) - price) > 0.004) fail(400, `The price of "${name}" has changed. Refresh the menu and try again.`);
      }
    }
    return {
      menu_item_id: menuItemId, name, price, quantity, note,
      kitchen_id: authoritative ? (row.kitchen_id ?? null) : kitchenFor(it.kitchen_id, row),
      variant_id: variant ? variant.id : null,
      addons_json: addons.length ? JSON.stringify(addons.map(a => ({ id: a.id, name: a.name, price: a.price }))) : null,
      tax_percent: row.tax_mode === 'none' ? null : (row.tax_percent ?? null), tax_mode: row.tax_mode === 'none' ? 'none' : 'gst',
      unit: row.sold_by === 'weight' ? (row.unit || 'kg') : null,
      portion_factor: variant ? variant.portion_factor : 1,
      held: allowHold && !authoritative && !historical && it.hold === true ? 1 : 0,
    };
  });
}

module.exports = { normalizeItems };
