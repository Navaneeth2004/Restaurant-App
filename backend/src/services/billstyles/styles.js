'use strict';
/** Admin: design the restaurant's own bill styles. */
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const repo = require('../../repositories/catalog/bill-styles.repo');
const assets = require('./assets');
const selection = require('./selection');
const { cleanSpec } = require('./spec');

const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,29}$/;
const MAX_STYLES = 30;
const slugify = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);

function clean(body = {}) {
  const name = clip(body.name, 60);
  if (!name) fail(400, 'Give the style a name.');
  return { name, description: clip(body.description, 300), specJson: JSON.stringify(cleanSpec(body.spec)) };
}

const one = (slug) => selection.list().find(s => s.slug === slug);

function create(body) {
  const fields = clean(body);
  const slug = slugify(fields.name);
  if (!SLUG_RE.test(slug)) fail(400, 'Use letters or numbers in the name.');
  if (repo.bySlug(slug)) fail(409, 'A style with this name already exists.');
  if (repo.count() >= MAX_STYLES) fail(403, `You can keep up to ${MAX_STYLES} bill styles. Delete one you do not use first.`);
  repo.insert({ slug, ...fields, now: new Date().toISOString() });
  return one(slug);
}

function update(slug, body) {
  if (!repo.bySlug(slug)) fail(404, 'Bill style not found.');
  repo.update(slug, clean(body), new Date().toISOString());
  assets.purgeUnused();
  return one(slug);
}

function remove(slug) {
  if (!repo.bySlug(slug)) fail(404, 'Bill style not found.');
  repo.remove(slug);
  selection.forget(slug);
  assets.purgeUnused();
}

/** Factory reset: every design and picture, and the choice of style. */
function removeAll() {
  repo.deleteAll();
  assets.removeAll();
  selection.forgetAll();
}

module.exports = { create, update, remove, removeAll, slugify, MAX_STYLES };
