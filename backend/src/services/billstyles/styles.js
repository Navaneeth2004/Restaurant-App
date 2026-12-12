'use strict';
/** Root console: design bill styles and decide who gets them free. */
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const repo = require('../../repositories/central/bill-styles.repo');
const features = require('../../repositories/central/features.repo');
const restaurants = require('../../repositories/central/restaurants.repo');
const assets = require('./assets');
const { cleanSpec, readSpec } = require('./spec');

const SLUG_RE = /^[a-z0-9][a-z0-9_-]{0,29}$/;
const MAX_PRICE = 100000;
const MAX_RULES = 300;
const MODES = ['free', 'hidden'];
/** In the rules URL this stands for "every style" (it cannot clash with a slug, which never starts with "_"). */
const ALL = '_all';
const slugify = (text) => String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30);

function clean(body = {}) {
  const name = clip(body.name, 60);
  if (!name) fail(400, 'Give the style a name.');
  const price = Number(body.price ?? 0);
  if (!Number.isInteger(price) || price < 0 || price > MAX_PRICE) fail(400, `The price must be a whole number from 0 to ${MAX_PRICE}.`);
  return { name, description: clip(body.description, 300), price, published: body.published !== false, specJson: JSON.stringify(cleanSpec(body.spec)) };
}

const rulesOf = (all, slug) => all.filter(r => r.style === slug).map(({ target, mode }) => ({ target, mode }));

function list() {
  const all = repo.allRules();
  return {
    styles: repo.list().map(row => ({
      slug: row.slug, name: row.name, description: row.description, price: row.price, published: !!row.published,
      spec: readSpec(row.spec_json), rules: rulesOf(all, row.slug),
    })),
    global_rules: rulesOf(all, '*'),
  };
}

const one = (slug) => list().styles.find(s => s.slug === slug);

function create(body) {
  const fields = clean(body);
  const slug = slugify(fields.name);
  if (!SLUG_RE.test(slug)) fail(400, 'Use letters or numbers in the name.');
  if (repo.bySlug(slug)) fail(409, 'A style with this name already exists.');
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
  assets.purgeUnused();
}

function validTarget(target) {
  if (typeof target !== 'string') return false;
  if (target.startsWith('plan:')) return !!features.subscriptionBySlug(target.slice(5));
  if (target.startsWith('rest:')) return !!restaurants.byId(target.slice(5));
  return false;
}

/** Replaces the rules of one style (or of every style, with `_all`). @param rules [{ target, mode }] */
function setRules(slug, rules) {
  const style = slug === ALL ? '*' : slug;
  if (style !== '*' && !repo.bySlug(style)) fail(404, 'Bill style not found.');
  if (!Array.isArray(rules) || rules.length > MAX_RULES) fail(400, 'The rules are not valid.');
  const rows = rules.map(r => ({ target: r && r.target, mode: r && r.mode }));
  const bad = rows.find(r => !MODES.includes(r.mode) || !validTarget(r.target));
  if (bad) fail(400, 'A rule names an unknown subscription or restaurant, or a wrong mode.');
  repo.replaceRules(style, [...new Map(rows.map(r => [r.target, r])).values()]);
  return list();
}

module.exports = { list, create, update, remove, setRules };