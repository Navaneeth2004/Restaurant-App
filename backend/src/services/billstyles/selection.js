'use strict';
/** What a restaurant sees and does with the ready-made styles and its own: the one it picked, and the one its bills use. */
const { fail } = require('../../lib/http');
const repo = require('../../repositories/catalog/bill-styles.repo');
const settings = require('../../repositories/catalog/settings.repo');
const presets = require('./presets');
const { readSpec } = require('./spec');

const KEY = 'bill_style';
/** Parcel bills: '' = the same style as above, STANDARD = the standard bill, else a style's slug. */
const PARCEL_KEY = 'bill_style_parcel';
const STANDARD = '_standard';

function list() {
  const chosen = settings.get(KEY);
  const ready = presets.PRESETS.map(p => ({ slug: p.slug, name: p.name, description: p.description, builtin: true, selected: p.slug === chosen, spec: p.spec }));
  return [...ready, ...repo.list().map(row => ({
    slug: row.slug, name: row.name, description: row.description, builtin: false, selected: row.slug === chosen, spec: readSpec(row.spec_json),
  }))];
}

/** What is picked: for dine-in (and parcels too, until they have their own) and for parcels. */
const choice = () => ({ main: settings.get(KEY) || '', parcel: settings.get(PARCEL_KEY) || '' });

/**
 * @param slug a style, or null for the standard bill
 * @param forParcel true: this is the parcel bills' own choice, where null = the same as the main style and STANDARD = the standard bill
 */
function select(slug, forParcel = false) {
  const key = forParcel ? PARCEL_KEY : KEY;
  if (slug === null) { settings.set(key, ''); return; }
  if (forParcel && slug === STANDARD) { settings.set(key, STANDARD); return; }
  const known = typeof slug === 'string' && (presets.bySlug(slug) || repo.bySlug(slug));
  if (!known) fail(404, 'Bill style not found.');
  settings.set(key, slug);
}

/** The style a bill of this kind uses now, or null (standard look). */
function current(forParcel = false) {
  const own = forParcel ? settings.get(PARCEL_KEY) || '' : '';
  const slug = own === STANDARD ? '' : own || settings.get(KEY) || '';
  const ready = presets.bySlug(slug);
  if (ready) return { slug: ready.slug, name: ready.name, spec: ready.spec };
  const row = repo.bySlug(slug);
  const spec = row ? readSpec(row.spec_json) : null;
  return row && spec ? { slug: row.slug, name: row.name, spec } : null;
}

/** A style is gone: bills that used it go back to the standard look (a style with the same name later must not take over silently). */
function forget(slug) {
  if (settings.get(KEY) === slug) settings.set(KEY, '');
  if (settings.get(PARCEL_KEY) === slug) settings.set(PARCEL_KEY, '');
}

function forgetAll() {
  settings.set(KEY, '');
  settings.set(PARCEL_KEY, '');
}

module.exports = { list, select, current, choice, forget, forgetAll };
