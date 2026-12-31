'use strict';
/**
 * Price lists (AC / non-AC / parcel ...). The menu price is the "Standard" list. A table is on one list; parcel orders use the list chosen
 * for parcels; an item or add-on a list does not mention keeps its normal price.
 * Delivery orders are parcel orders in this app, so the parcel list covers them.
 */
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { clip, toInt, isNum } = require('../../lib/input');
const { isParcelId } = require('../../lib/ids');
const { round2 } = require('../../lib/money');
const repo = require('../../repositories/catalog/price-lists.repo');
const settings = require('../../repositories/catalog/settings.repo');
const menu = require('../../repositories/catalog/menu.repo');
const optionsRepo = require('../../repositories/catalog/menu-options.repo');

const MAX_LISTS = 12;
const MAX_PRICE = 1000000;
const PARCEL_KEY = 'parcel_price_list';

const parcelList = () => { const id = toInt(settings.get(PARCEL_KEY)); return id !== null && repo.byId(id) ? id : null; };

/** The lists, and which one parcel orders use. */
const list = () => ({ lists: repo.all(), parcel_list: parcelList() });

function create(body = {}) {
  const name = clip(body.name, 40);
  if (!name) fail(400, 'Give the price list a name.');
  if (repo.all().length >= MAX_LISTS) fail(403, `You can have at most ${MAX_LISTS} price lists.`);
  if (repo.all().some(l => l.name.toLowerCase() === name.toLowerCase())) fail(409, 'A price list with that name already exists.');
  return repo.byId(repo.insert(name, new Date().toISOString()));
}

function rename(id, body = {}) {
  if (!repo.byId(id)) fail(404, 'Price list not found.');
  const name = clip(body.name, 40);
  if (!name) fail(400, 'Give the price list a name.');
  if (repo.all().some(l => l.id !== id && l.name.toLowerCase() === name.toLowerCase())) fail(409, 'A price list with that name already exists.');
  repo.rename(id, name);
  return repo.byId(id);
}

/** Tables on the list go back to the standard prices. */
function remove(id) {
  if (!repo.byId(id)) fail(404, 'Price list not found.');
  repo.remove(id);
}

/** Which list parcel orders use (null = standard prices). */
function setParcelList(raw) {
  const id = raw === null || raw === undefined || raw === '' ? null : toInt(raw);
  if (id !== null && !repo.byId(id)) fail(404, 'Price list not found.');
  settings.set(PARCEL_KEY, id === null ? '' : String(id));
  return parcelList();
}

/** The list a table's orders are priced on: parcel orders use the parcel list, a table its own list; null = standard. */
function listForTable(tableId) {
  if (isParcelId(tableId)) return parcelList();
  const id = repo.tableList(tableId);
  return id !== null && repo.byId(id) ? id : null;
}

function assignTable(tableId, raw) {
  const id = raw === null || raw === undefined || raw === '' ? null : toInt(raw);
  if (id !== null && !repo.byId(id)) fail(404, 'Price list not found.');
  repo.assignTable(tableId, id);
}

/** Every price the list overrides: [{ menu_item_id, variant_id (0 = the item), price }]. */
function prices(id) {
  if (!repo.byId(id)) fail(404, 'Price list not found.');
  return repo.pricesOf(id);
}

/** Sets prices; a null price takes the override away (the item costs its normal price again). */
function setPrices(id, body = {}) {
  if (!repo.byId(id)) fail(404, 'Price list not found.');
  const rows = Array.isArray(body.prices) ? body.prices : [];
  if (!rows.length || rows.length > 5000) fail(400, 'Send the prices to change.');
  tx(() => {
    for (const row of rows) {
      const itemId = toInt(row.menu_item_id), variantId = row.variant_id ? toInt(row.variant_id) : 0;
      const item = itemId === null ? null : menu.rawById(itemId);
      if (!item) fail(400, 'An item on the list is no longer on the menu.');
      if (variantId && !optionsRepo.variantsOf(itemId).some(v => v.id === variantId)) fail(400, `That portion of "${item.name}" does not exist.`);
      if (row.price === null || row.price === '' || row.price === undefined) { repo.clearPrice(id, itemId, variantId || 0); continue; }
      const price = parseFloat(row.price);
      if (!isNum(price) || price < 0 || price > MAX_PRICE) fail(400, `The price of "${item.name}" must be between 0 and ${MAX_PRICE}.`);
      repo.setPrice(id, itemId, variantId || 0, round2(price));
    }
  });
  return repo.pricesOf(id);
}

/** Every add-on price the list overrides: [{ addon_id, price }]. */
function addonPrices(id) {
  if (!repo.byId(id)) fail(404, 'Price list not found.');
  return repo.addonPricesOf(id);
}

/** Sets add-on prices; a null price takes the override away (the add-on costs its normal price again). */
function setAddonPrices(id, body = {}) {
  if (!repo.byId(id)) fail(404, 'Price list not found.');
  const rows = Array.isArray(body.prices) ? body.prices : [];
  if (!rows.length || rows.length > 5000) fail(400, 'Send the prices to change.');
  tx(() => {
    for (const row of rows) {
      const addonId = toInt(row.addon_id);
      const addon = addonId === null ? null : optionsRepo.addonById(addonId);
      if (!addon) fail(400, 'An add-on on the list no longer exists.');
      if (row.price === null || row.price === '' || row.price === undefined) { repo.clearAddonPrice(id, addonId); continue; }
      const price = parseFloat(row.price);
      if (!isNum(price) || price < 0 || price > MAX_PRICE) fail(400, `The price of "${addon.name}" must be between 0 and ${MAX_PRICE}.`);
      repo.setAddonPrice(id, addonId, round2(price));
    }
  });
  return repo.addonPricesOf(id);
}

/** The price of one add-on on a list, or its normal price when the list does not change it. */
const addonPriceOn = (listId, addon) => (listId === null || listId === undefined ? addon.price : repo.addonPriceOf(listId, addon.id) ?? addon.price);

/** The list a sale is priced on: the table's own list, else the parcel list for a parcel, else the standard prices (null). */
const listFor = (tableId, orderType) => (tableId ? listForTable(String(tableId)) : orderType === 'parcel' ? parcelList() : null);

/** The price of one item (or portion) on a list, or null when the list does not change it. */
const priceOn = (listId, itemId, variantId) => (listId === null || listId === undefined ? null : repo.priceOf(listId, itemId, variantId || 0));

/** Menu items as they are priced on a list (item and portion prices replaced). With no list, the items as they are. */
function overlay(items, listId) {
  if (listId === null || listId === undefined) return items;
  const map = new Map(repo.pricesOf(listId).map(p => [`${p.menu_item_id}:${p.variant_id}`, p.price]));
  const addons = new Map(repo.addonPricesOf(listId).map(p => [p.addon_id, p.price]));
  if (!map.size && !addons.size) return items;
  return items.map(i => ({
    ...i,
    price: map.get(`${i.id}:0`) ?? i.price,
    variants: (i.variants || []).map(v => ({ ...v, price: map.get(`${i.id}:${v.id}`) ?? v.price })),
    addon_groups: (i.addon_groups || []).map(g => ({ ...g, addons: (g.addons || []).map(a => ({ ...a, price: addons.get(a.id) ?? a.price })) })),
  }));
}

module.exports = {
  list, create, rename, remove, setParcelList, listForTable, listFor, assignTable, prices, setPrices, addonPrices, setAddonPrices, priceOn, addonPriceOn, overlay,
};
