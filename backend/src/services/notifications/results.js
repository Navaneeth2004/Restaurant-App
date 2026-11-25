'use strict';
/** What the root console sees of the notifications it sent: audience, reads, live poll counts and who voted what. */
const { fail } = require('../../lib/http');
const { parseJson } = require('../../lib/json');
const announcements = require('../../repositories/central/announcements.repo');
const who = require('./audience');
const { notify } = require('./notify');

function describe(targets) {
  if (targets.includes('all')) return 'Everyone';
  const plans = targets.filter(t => t.startsWith('plan:')).map(t => t.slice(5));
  const count = targets.filter(t => t.startsWith('rest:')).length;
  return [plans.length ? `Subscriptions: ${plans.join(', ')}` : '', count ? `${count} restaurant${count === 1 ? '' : 's'}` : ''].filter(Boolean).join(' + ');
}

function pollOf(a, options) {
  const counts = new Map(announcements.tally(a.id).map(t => [t.option_index, t.n]));
  return { options, closed: !!a.poll_closed_at, counts: options.map((label, i) => ({ label, votes: counts.get(i) || 0 })) };
}

function summary(a) {
  const targets = announcements.targetsOf(a.id);
  const options = parseJson(a.options_json, null);
  return {
    id: a.id, kind: a.kind, title: a.title, body: a.body, popup: !!a.popup, created_at: a.created_at,
    audience: describe(targets), recipients: who.idsFor(targets).size, read_count: announcements.readCount(a.id),
    poll: options && pollOf(a, options),
  };
}

const list = () => announcements.listManual().map(summary);

function detail(id) {
  const a = announcements.byId(id);
  if (!a || a.automatic) fail(404, 'Notification not found.');
  const out = summary(a);
  if (out.poll) {
    out.poll.voters = announcements.voters(id).map(v => ({
      restaurant: v.restaurant || '(deleted restaurant)', option: out.poll.options[v.option_index], voted_by: v.voted_by, at: v.updated_at,
    }));
  }
  return out;
}

function closePoll(id) {
  const a = announcements.byId(id);
  if (!a || a.automatic) fail(404, 'Notification not found.');
  if (a.kind !== 'poll') fail(400, 'Only a poll can be closed.');
  announcements.closePoll(id, new Date().toISOString());
  notify([...who.idsFor(announcements.targetsOf(id))]);
  return detail(id);
}

module.exports = { list, detail, closePoll };
