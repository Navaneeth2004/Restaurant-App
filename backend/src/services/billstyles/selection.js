'use strict';
/** What a restaurant sees and does: the styles it may look at, the one it picked, and the one its bills use. */
const { fail } = require('../../lib/http');
const repo = require('../../repositories/central/bill-styles.repo');
const settings = require('../../repositories/catalog/settings.repo');
const { stateFinder } = require('./access');
const { readSpec } = require('./spec');

const KEY = 'bill_style';
/** Parcel bills: '' = the same style as above, STANDARD = the standard bill, else a style's slug. */
const PARCEL_KEY = 'bill_style_parcel';
const STANDARD = '_standard';

function list(restaurant) {
  const stateOf = stateFinder(restaurant);
  const chosen = settings.get(KEY);
  return repo.list().map(row => ({ row, state: stateOf(row) })).filter(x => x.state !== 'hidden').map(({ row, state }) => ({
    slug: row.slug, name: row.name, description: row.description, price: row.price, state,
    selected: state === 'free' && row.slug === chosen, spec: readSpec(row.spec_json),
  }));
}

/** What is picked: for dine-in (and parcels too, until they have their own) and for parcels. */
const choice = () => ({ main: settings.get(KEY) || '', parcel: settings.get(PARCEL_KEY) || '' });

/**
 * @param slug a style, or null for the standard bill
 * @param forParcel true: this is the parcel bills' own choice, where null = the same as the main style and STANDARD = the standard bill
 */
function select(restaurant, slug, forParcel = false) {
  const key = forParcel ? PARCEL_KEY : KEY;
  if (slug === null) { settings.set(key, ''); return; }
  if (forParcel && slug === STANDARD) { settings.set(key, STANDARD); return; }
  const row = typeof slug === 'string' ? repo.bySlug(slug) : null;
  const state = row ? stateFinder(restaurant)(row) : 'hidden';
  if (state === 'hidden') fail(404, 'Bill style not found.');
  if (state === 'locked') fail(403, 'This bill style is not unlocked for your restaurant yet.', { code: 'style_locked' });
  settings.set(key, row.slug);
}

/** The style a bill of this kind uses now, or null (standard look). Checked again here, so a lost right never prints a locked style. */
function current(restaurant, forParcel = false) {
  const own = forParcel ? settings.get(PARCEL_KEY) || '' : '';
  const slug = own === STANDARD ? '' : own || settings.get(KEY) || '';
  const row = repo.bySlug(slug);
  const spec = row ? readSpec(row.spec_json) : null;
  if (!row || !spec || stateFinder(restaurant)(row) !== 'free') return null;
  return { slug: row.slug, name: row.name, spec };
}

/** The saved style's slug when this server has no such style (a restore from another server), else null. Runs in the restaurant's context. */
function missingChoice() {
  return [settings.get(KEY), settings.get(PARCEL_KEY)].find(slug => slug && slug !== STANDARD && !repo.bySlug(slug)) || null;
}

module.exports = { list, select, current, choice, missingChoice };