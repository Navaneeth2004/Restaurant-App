'use strict';
/** Portions (variants) and add-ons of the menu: saving them, and attaching them to the menu list the apps read. */
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { clip, toInt, isNum } = require('../../lib/input');
const { round2 } = require('../../lib/money');
const repo = require('../../repositories/catalog/menu-options.repo');
const menu = require('../../repositories/catalog/menu.repo');

const MAX_VARIANTS = 12;
const MAX_GROUPS = 40;
const MAX_ADDONS = 40;
const MAX_PRICE = 1000000;

const flag = (v, fallback = 1) => (v === undefined || v === null ? fallback : (v === true || v === 1 || v === 'true' || v === '1' ? 1 : 0));

function price(v, what, allowZero = true) {
  const n = parseFloat(v);
  if (!isNum(n) || n < 0 || n > MAX_PRICE || (!allowZero && n === 0)) fail(400, `${what} must be a number between ${allowZero ? 0 : 0.01} and ${MAX_PRICE}.`);
  return round2(n);
}

/** Every menu item with its `variants` and `addon_groups` (the groups carry their choices). */
function attach(items) {
  const variants = new Map(), links = new Map(), choices = new Map();
  for (const v of repo.allVariants()) variants.set(v.menu_item_id, [...(variants.get(v.menu_item_id) || []), v]);
  for (const a of repo.allAddons()) choices.set(a.group_id, [...(choices.get(a.group_id) || []), a]);
  const groups = new Map(repo.groups().map(g => [g.id, { ...g, addons: choices.get(g.id) || [] }]));
  for (const l of repo.links()) if (groups.has(l.group_id)) links.set(l.menu_item_id, [...(links.get(l.menu_item_id) || []), groups.get(l.group_id)]);
  return items.map(i => ({
    ...i,
    variants: variants.get(i.id) || [],
    addon_groups: (links.get(i.id) || []).sort((a, b) => a.sort_order - b.sort_order || a.id - b.id),
  }));
}

/** Checks a list of portions and returns it clean (name, price, stock factor, on/off); fails with the first problem. */
function cleanVariants(list) {
  if (!Array.isArray(list)) fail(400, 'variants must be a list.');
  if (list.length > MAX_VARIANTS) fail(400, `An item can have at most ${MAX_VARIANTS} portions.`);
  const names = new Set();
  const rows = list.map((v) => {
    const name = clip(v && v.name, 40);
    if (!name) fail(400, 'Every portion needs a name (for example Half).');
    if (names.has(name.toLowerCase())) fail(400, `Two portions are both called "${name}".`);
    names.add(name.toLowerCase());
    const factor = parseFloat(v.portion_factor === undefined || v.portion_factor === '' ? 1 : v.portion_factor);
    if (!isNum(factor) || factor <= 0 || factor > 100) fail(400, `The stock factor of "${name}" must be more than 0 and at most 100.`);
    return { id: toInt(v.id), name, price: price(v.price, `The price of "${name}"`), portion_factor: Math.round(factor * 1000) / 1000, available: flag(v.available) };
  });
  return rows;
}

/** Replaces the portions of one item: rows with an id are updated, new ones added, the others removed. */
function saveVariants(itemId, list) {
  if (!menu.rawById(itemId)) fail(404, 'Not found');
  const rows = cleanVariants(list);
  tx(() => {
    const own = new Set(repo.variantsOf(itemId).map(v => v.id));
    const keep = [];
    rows.forEach((v, i) => {
      if (v.id && own.has(v.id)) { repo.updateVariant(v.id, v, i); keep.push(v.id); } else keep.push(repo.insertVariant(itemId, v, i));
    });
    repo.deleteVariants(itemId, keep);
  });
  return repo.variantsOf(itemId);
}


/** Creates (no id) or changes an add-on group together with its choices. */
function saveGroup(id, body = {}) {
  const name = clip(body.name, 40);
  if (!name) fail(400, 'The group needs a name (for example Extras).');
  const list = Array.isArray(body.addons) ? body.addons : [];
  if (list.length > MAX_ADDONS) fail(400, `A group can have at most ${MAX_ADDONS} choices.`);
  if (id === null && repo.groups().length >= MAX_GROUPS) fail(400, `At most ${MAX_GROUPS} add-on groups.`);
  if (id !== null && !repo.groupById(id)) fail(404, 'Not found');
  const choices = list.map((a) => {
    const n = clip(a && a.name, 40);
    if (!n) fail(400, 'Every choice needs a name.');
    return { id: toInt(a.id), name: n, price: price(a.price === undefined || a.price === '' ? 0 : a.price, `The price of "${n}"`), available: flag(a.available) };
  });
  const group = { name, required: flag(body.required, 0), multiple: flag(body.multiple, 1) };
  const gid = tx(() => {
    const groupId = id === null ? repo.insertGroup(group, repo.groups().length) : (repo.updateGroup(id, group), id);
    const own = new Set(repo.addonsOf(groupId).map(a => a.id));
    const keep = [];
    choices.forEach((a, i) => {
      if (a.id && own.has(a.id)) { repo.updateAddon(a.id, a, i); keep.push(a.id); } else keep.push(repo.insertAddon(groupId, a, i));
    });
    repo.deleteAddons(groupId, keep);
    return groupId;
  });
  return { ...repo.groupById(gid), addons: repo.addonsOf(gid) };
}

function removeGroup(id) {
  if (!repo.groupById(id)) fail(404, 'Not found');
  repo.deleteGroup(id);
  return { success: true };
}

/** Which add-on groups an item offers. */
function linkGroups(itemId, ids) {
  if (!menu.rawById(itemId)) fail(404, 'Not found');
  if (!Array.isArray(ids)) fail(400, 'group_ids must be a list.');
  const wanted = [...new Set(ids.map(toInt))];
  if (wanted.some(g => g === null || !repo.groupById(g))) fail(400, 'An add-on group was not found.');
  tx(() => { repo.clearLinks(itemId); wanted.forEach(g => repo.link(itemId, g)); });
  return { group_ids: repo.groupIdsOf(itemId) };
}

module.exports = { attach, cleanVariants, saveVariants, saveGroup, removeGroup, linkGroups, listGroups: () => repo.groups().map(g => ({ ...g, addons: repo.addonsOf(g.id) })) };
