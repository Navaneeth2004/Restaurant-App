'use strict';
/** Kitchens of a restaurant. The first one is the main kitchen; items without a kitchen of their own go to the main one. */
const ctx = require('../../db/context');
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const kitchens = require('../../repositories/catalog/kitchens.repo');
const limits = require('../restaurants/limits');

/** Safety cap for every plan, on top of the plan's own `max_kitchens` limit. */
const MAX_KITCHENS = 10;

const list = () => kitchens.list();

function requireKitchen(id) {
  const kitchen = Number.isInteger(id) ? kitchens.byId(id) : null;
  if (!kitchen) fail(404, 'Kitchen not found');
  return kitchen;
}

function cleanName(name, exceptId) {
  const clean = clip(name, 40);
  if (!clean) fail(400, 'Name required');
  const clash = kitchens.byName(clean);
  if (clash && clash.id !== exceptId) fail(409, 'A kitchen with this name already exists.');
  return clean;
}

function create(name) {
  const clean = cleanName(name, null);
  return tx(() => {
    const have = kitchens.count();
    if (have >= MAX_KITCHENS) fail(403, `A restaurant can have at most ${MAX_KITCHENS} kitchens.`);
    const lim = limits.check(ctx.get().restaurant, 'max_kitchens', have);
    if (!lim.ok) fail(403, `Your plan allows up to ${lim.limit} kitchens.`, { code: 'plan_limit' });
    return kitchens.byId(kitchens.insert(clean, have === 0));
  });
}

function rename(id, name) {
  requireKitchen(id);
  kitchens.rename(id, cleanName(name, id));
  return kitchens.byId(id);
}

function makeMain(id) {
  requireKitchen(id);
  kitchens.setMain(id);
  return kitchens.list();
}

function remove(id) {
  tx(() => {
    const kitchen = requireKitchen(id);
    if (kitchen.is_main && kitchens.count() > 1) fail(400, 'This is the main kitchen. Make another kitchen the main one first.');
    kitchens.unassign(id);
    kitchens.remove(id);
  });
  return { success: true };
}

module.exports = { list, create, rename, makeMain, remove };
