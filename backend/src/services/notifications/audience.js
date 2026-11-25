'use strict';
/** Who a notification is for. Stored as targets: "all", "plan:<slug>" or "rest:<restaurantId>". */
const { fail } = require('../../lib/http');
const features = require('../../repositories/central/features.repo');
const restaurants = require('../../repositories/central/restaurants.repo');

const MAX_VALUES = 200;

/** @param audience { type: 'all' | 'plans' | 'restaurants', values: string[] } @returns the list of targets */
function targetsFor(audience) {
  const type = audience && audience.type;
  if (type === 'all') return ['all'];
  const values = [...new Set(Array.isArray(audience && audience.values) ? audience.values.map(String) : [])];
  if (!values.length) fail(400, 'Choose who should get this.');
  if (values.length > MAX_VALUES) fail(400, `Choose at most ${MAX_VALUES} at once.`);
  if (type === 'plans') {
    const unknown = values.find(v => !features.subscriptionBySlug(v));
    if (unknown !== undefined) fail(400, `Unknown subscription: ${unknown}`);
    return values.map(v => `plan:${v}`);
  }
  if (type === 'restaurants') {
    const unknown = values.find(v => !restaurants.byId(v));
    if (unknown !== undefined) fail(400, `Unknown restaurant: ${unknown}`);
    return values.map(v => `rest:${v}`);
  }
  return fail(400, 'Choose who should get this.');
}

/** The restaurants a list of targets reaches right now. */
function idsFor(targets) {
  const out = new Set();
  for (const t of targets) {
    if (t === 'all') restaurants.idsAndFiles().forEach(r => out.add(r.id));
    else if (t.startsWith('plan:')) restaurants.idsOnPlan(t.slice(5)).forEach(id => out.add(id));
    else if (t.startsWith('rest:')) out.add(t.slice(5));
  }
  return out;
}

module.exports = { targetsFor, idsFor };
