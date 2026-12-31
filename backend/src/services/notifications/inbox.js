'use strict';
/** What one restaurant sees: its notifications, read marks and poll votes. Read state belongs to the restaurant, not to a person. */
const { fail } = require('../../lib/http');
const { parseJson } = require('../../lib/json');
const announcements = require('../../repositories/central/announcements.repo');
const reminders = require('./reminders');
const sender = require('./sender');

/** Results are shown only after this restaurant voted or the poll closed. */
function pollOf(a, myOption) {
  const options = parseJson(a.options_json, []);
  const closed = !!a.poll_closed_at;
  const counts = closed || myOption !== undefined ? new Map(announcements.tally(a.id).map(t => [t.option_index, t.n])) : null;
  return { options, closed, my_vote: myOption ?? null, results: counts && options.map((label, i) => ({ label, votes: counts.get(i) || 0 })) };
}

const itemOf = (a, mine) => ({
  id: a.id, kind: a.kind, title: a.title, body: a.body, popup: !!a.popup, created_at: a.created_at, read: !!a.is_read,
  poll: a.kind === 'poll' ? pollOf(a, mine.get(a.id)) : null,
});

/** @param restaurant the restaurant row from the request context */
function list(restaurant) {
  reminders.remind(restaurant);
  const mine = new Map(announcements.votesOf(restaurant.id).map(v => [v.announcement_id, v.option_index]));
  const items = announcements.forRestaurant(restaurant.id, restaurant.plan).map(a => itemOf(a, mine));
  return { unread: items.filter(i => !i.read).length, sender: sender.name(), items };
}

/** @param body { ids: number[] } or { all: true } */
function markRead(restaurant, body = {}) {
  const wanted = body.all === true ? null : new Set((Array.isArray(body.ids) ? body.ids : []).map(Number));
  const ids = announcements.forRestaurant(restaurant.id, restaurant.plan)
    .filter(a => !a.is_read && (wanted === null || wanted.has(a.id))).map(a => a.id);
  if (ids.length) announcements.markRead(restaurant.id, ids, new Date().toISOString());
}

/** One vote per restaurant; it can be changed until the poll closes. */
function vote(restaurant, id, option, staffName) {
  const a = Number.isInteger(id) ? announcements.visible(id, restaurant.id, restaurant.plan) : null;
  if (!a || a.kind !== 'poll') fail(404, 'Poll not found.');
  if (a.poll_closed_at) fail(409, 'This poll is closed.');
  const options = parseJson(a.options_json, []);
  if (!Number.isInteger(option) || option < 0 || option >= options.length) fail(400, 'Choose one of the options.');
  const now = new Date().toISOString();
  announcements.saveVote(id, restaurant.id, option, staffName || null, now);
  announcements.markRead(restaurant.id, [id], now);
  return { poll: pollOf(a, option) };
}

module.exports = { list, markRead, vote };
