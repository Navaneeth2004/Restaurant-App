'use strict';
/** Notices the system writes by itself. A notice with a `key` is created only once. */
const { FEATURES } = require('../../config/features');
const restaurants = require('../../repositories/central/restaurants.repo');
const announcements = require('../../repositories/central/announcements.repo');
const catalog = require('../features/catalog');
const { notify } = require('./notify');

const planName = (slug) => { const s = catalog.load().subs.get(slug); return s ? s.name : slug; };
const dateText = (iso) => new Date(iso).toISOString().slice(0, 10);
const planLine = (r) => `You are on the ${planName(r.plan)} plan, which ${r.trial_ends_at ? `lasts until ${dateText(r.trial_ends_at)}` : 'has no end date'}.`;

/** @returns true when a new notice was written (false: the same key already exists) */
function send(restaurantIds, { title, body, popup = false, key = null }) {
  const id = announcements.insert({ kind: 'message', title, body, popup, automatic: true, key, now: new Date().toISOString() });
  if (id === null) return false;
  announcements.addTargets(id, restaurantIds.map(r => `rest:${r}`));
  notify(restaurantIds);
  return true;
}

/** @param r { id, name, plan, trial_ends_at } */
const welcome = (r) => send([r.id], { title: `Welcome, ${r.name}!`, body: planLine(r), popup: true, key: `welcome:${r.id}` });
const planChanged = (r) => send([r.id], { title: 'Your plan was changed', body: planLine(r) });

/** Never carries the private root note. */
function ticketResolved(ticket) {
  if (!restaurants.byId(ticket.restaurant_id)) return;
  send([ticket.restaurant_id], { title: `Ticket #${ticket.id} was resolved`, body: `Support marked your ticket "${ticket.title}" as resolved.` });
}

/** @param message the reason root typed when switching it off (shown after the standard sentence) */
function featureSwitched(restaurantIds, feature, off, message = null) {
  const def = FEATURES.find(f => f.key === feature);
  const label = def ? def.label : feature;
  const why = off && message ? ` ${message}` : '';
  send(restaurantIds, { title: 'Feature change', body: off ? `${label} is switched off for now.${why}` : `${label} is available again.` });
}

module.exports = { send, welcome, planChanged, ticketResolved, featureSwitched, dateText };
