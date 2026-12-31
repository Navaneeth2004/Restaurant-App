'use strict';
/** Root writes an update, a message or a poll for some restaurants. Restaurants see the sender as the company name set in the root console ("Developer" until one is set). */
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const announcements = require('../../repositories/central/announcements.repo');
const who = require('./audience');
const { notify } = require('./notify');
const results = require('./results');

const KINDS = ['update', 'message', 'poll'];

function pollOptions(raw) {
  const options = (Array.isArray(raw) ? raw : []).map(o => clip(o, 80)).filter(Boolean);
  if (options.length < 2 || options.length > 6) fail(400, 'A poll needs 2 to 6 options.');
  if (new Set(options).size !== options.length) fail(400, 'Each option must be different.');
  return options;
}

/** @returns the new notification as the root console shows it */
function create(body = {}) {
  if (!KINDS.includes(body.kind)) fail(400, 'Choose update, message or poll.');
  const title = clip(body.title, 120);
  if (!title) fail(400, 'Give it a title.');
  const text = clip(body.body, 2000);
  if (body.kind !== 'poll' && !text) fail(400, 'Write the message.');
  const options = body.kind === 'poll' ? pollOptions(body.options) : null;
  const targets = who.targetsFor(body.audience);
  const ids = [...who.idsFor(targets)];
  if (!ids.length) fail(400, 'No restaurant matches that audience.');

  const id = announcements.insert({ kind: body.kind, title, body: text, options, popup: body.popup === true, now: new Date().toISOString() });
  announcements.addTargets(id, targets);
  notify(ids);
  return results.detail(id);
}

module.exports = { create };
