'use strict';
/** What a restaurant sees and does: the styles it may look at, the one it picked, and the one its bills use. */
const { fail } = require('../../lib/http');
const repo = require('../../repositories/central/bill-styles.repo');
const settings = require('../../repositories/catalog/settings.repo');
const { stateFinder } = require('./access');
const { readSpec } = require('./spec');

const KEY = 'bill_style';

function list(restaurant) {
  const stateOf = stateFinder(restaurant);
  const chosen = settings.get(KEY);
  return repo.list().map(row => ({ row, state: stateOf(row) })).filter(x => x.state !== 'hidden').map(({ row, state }) => ({
    slug: row.slug, name: row.name, description: row.description, price: row.price, state,
    selected: state === 'free' && row.slug === chosen, spec: readSpec(row.spec_json),
  }));
}

/** @param slug a style, or null for the standard bill */
function select(restaurant, slug) {
  if (slug === null) { settings.set(KEY, ''); return; }
  const row = typeof slug === 'string' ? repo.bySlug(slug) : null;
  const state = row ? stateFinder(restaurant)(row) : 'hidden';
  if (state === 'hidden') fail(404, 'Bill style not found.');
  if (state === 'locked') fail(403, 'This bill style is not unlocked for your restaurant yet.', { code: 'style_locked' });
  settings.set(KEY, row.slug);
}

/** The style the bills use now, or null (standard look). Checked again here, so a lost right never prints a locked style. */
function current(restaurant) {
  const row = repo.bySlug(settings.get(KEY) || '');
  const spec = row ? readSpec(row.spec_json) : null;
  if (!row || !spec || stateFinder(restaurant)(row) !== 'free') return null;
  return { slug: row.slug, name: row.name, spec };
}

module.exports = { list, select, current };