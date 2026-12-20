'use strict';
/** Global feature switches: turn a feature off for EVERY restaurant at once (for example while it is buggy). */
const { KEYS } = require('../../config/features');
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const features = require('../../repositories/central/features.repo');
const restaurants = require('../../repositories/central/restaurants.repo');
const auto = require('../notifications/auto');
const catalog = require('./catalog');
const { notifyAll } = require('./notify');

const list = () => features.listSwitches();

/** @param off true = switch off for everyone (with an optional message users see), false = switch back on
 *  @param tellRestaurants also write a notification for every restaurant (it carries the message too) */
function set(feature, off, message, tellRestaurants = true) {
  if (!KEYS.has(feature)) fail(404, 'Unknown feature.');
  const note = clip(message, 200) || null;
  if (off) features.setSwitch(feature, note, new Date().toISOString());
  else features.clearSwitch(feature);
  catalog.clear();
  notifyAll();
  if (tellRestaurants) auto.featureSwitched(restaurants.idsAndFiles().map(r => r.id), feature, off, note);
}

module.exports = { list, set };
