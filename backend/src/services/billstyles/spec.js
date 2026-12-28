'use strict';
/**
 * A bill style is DATA, never code: a stack of blocks (logo, text, items, totals, picture ...) that the one trusted bill
 * renderer draws. A style changes the look, the order and the wording, but never the figures: the items block (with the
 * customer GSTIN box) and the totals block are required and are always printed by the app.
 * Version 1 styles (a handful of settings) are converted on the fly.
 */
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const { randomHex } = require('../../lib/crypto');
const { parseJson } = require('../../lib/json');
const assets = require('../../repositories/central/bill-assets.repo');

const FONTS = [
  'mono', 'sans', 'serif', 'rounded', 'condensed', 'elegant', 'display', 'hand',
  'plex-mono', 'roboto-condensed', 'noto-sans', 'noto-serif', 'oswald', 'montserrat', 'bitter', // bundled with the app (frontend/src/styles/fonts)
];
const HEX = /^#[0-9a-f]{6}$/i;
const ID_RE = /^[a-z0-9]{3,16}$/;
const ASSET_RE = /^[a-f0-9]{24}$/;
const MAX_BLOCKS = 30;
const LABEL_MAX = 16;
const LABELS = { item: 'Item', qty: 'Qty', price: 'Price', total: 'Total', subtotal: 'Subtotal', tax: 'GST', grand: 'Total' };

const bool = (raw, fallback) => (raw === undefined ? fallback : raw === true);
function int(raw, min, max, fallback, label) {
  const n = raw === undefined ? fallback : Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) fail(400, `${label} must be a whole number from ${min} to ${max}.`);
  return n;
}
function pick(raw, list, fallback, label) {
  if (raw === undefined) return fallback;
  if (!list.includes(raw)) fail(400, `Choose a valid ${label}.`);
  return raw;
}
/** '' = no colour (the block inherits). */
function color(raw, fallback) {
  if (raw === undefined || raw === null || raw === '') return fallback;
  if (!HEX.test(String(raw))) fail(400, 'A colour must look like #f97316.');
  return String(raw).toLowerCase();
}
const label = (raw, key) => clip(raw && raw[key], LABEL_MAX) || LABELS[key];
/** Wording that may be blank on purpose: only a missing value gets the fallback. */
const words = (raw, fallback, max) => (raw === undefined ? fallback : clip(raw, max));

const TYPES = {
  logo: (b) => ({ size: int(b.size, 24, 160, 64, 'Logo size') }),
  text: (b) => ({
    text: clip(b.text, 300), size: int(b.size, 8, 40, 12, 'Text size'), bold: bool(b.bold, false), italic: bool(b.italic, false),
    caps: bool(b.caps, false), color: color(b.color, ''),
  }),
  restaurant: (b) => ({
    nameSize: int(b.nameSize, 12, 36, 18, 'Name size'), showAddress: bool(b.showAddress, true), showPhone: bool(b.showPhone, true), color: color(b.color, ''),
  }),
  meta: (b) => ({
    layout: pick(b.layout, ['row', 'stack'], 'row', 'layout'), size: int(b.size, 9, 16, 11, 'Text size'), showTable: bool(b.showTable, true),
    showDate: bool(b.showDate, true), showTime: bool(b.showTime, true), showInvoice: bool(b.showInvoice, false), showCustomer: bool(b.showCustomer, false),
  }),
  items: (b) => ({
    look: pick(b.look, ['plain', 'dotted', 'striped', 'boxed'], 'plain', 'items look'), size: int(b.size, 9, 16, 13, 'Text size'),
    labels: { item: label(b.labels, 'item'), qty: label(b.labels, 'qty'), price: label(b.labels, 'price'), total: label(b.labels, 'total') },
    showNotes: bool(b.showNotes, true),
  }),
  totals: (b) => ({
    look: pick(b.look, ['boxed', 'plain', 'big'], 'boxed', 'totals look'), size: int(b.size, 9, 24, 13, 'Text size'),
    labels: { subtotal: label(b.labels, 'subtotal'), tax: label(b.labels, 'tax'), grand: label(b.labels, 'grand') },
  }),
  image: (b) => {
    if (!ASSET_RE.test(String(b.asset)) || !assets.exists(b.asset)) fail(400, 'A picture block needs an uploaded picture.');
    return { asset: b.asset, width: int(b.width, 10, 100, 100, 'Picture width'), radius: int(b.radius, 0, 32, 0, 'Corner radius') };
  },
  divider: (b) => ({ line: pick(b.line, ['dashed', 'solid', 'dotted', 'double'], 'dashed', 'line'), thickness: int(b.thickness, 1, 4, 1, 'Thickness'), color: color(b.color, '') }),
  spacer: (b) => ({ height: int(b.height, 2, 80, 12, 'Space height') }),
  // the next blocks print what the restaurant entered under Bill details; the style only decides how they look
  upi: (b) => ({ size: int(b.size, 80, 220, 140, 'QR size'), caption: words(b.caption, 'Scan to pay', 40) }),
  review: (b) => ({ size: int(b.size, 80, 220, 140, 'QR size'), caption: words(b.caption, 'Rate us on Google', 40) }),
  social: (b) => ({ size: int(b.size, 9, 20, 12, 'Text size'), bold: bool(b.bold, true), caption: words(b.caption, 'Follow us', 30) }),
  offer: (b) => ({ size: int(b.size, 9, 20, 12, 'Text size'), title: words(b.title, 'Next visit offer', 30), boxed: bool(b.boxed, true) }),
  business: (b) => ({
    size: int(b.size, 8, 14, 11, 'Text size'), showGstin: bool(b.showGstin, true), showLegalName: bool(b.showLegalName, true), showFssai: bool(b.showFssai, true),
  }),
  token: (b) => ({ size: int(b.size, 24, 96, 48, 'Token size'), label: words(b.label, 'TOKEN', 16) }),
};

function cleanBlock(raw, taken) {
  if (!raw || typeof raw !== 'object' || !TYPES[raw.type]) fail(400, 'A block has an unknown type.');
  let id = typeof raw.id === 'string' && ID_RE.test(raw.id) && !taken.has(raw.id) ? raw.id : randomHex(4);
  while (taken.has(id)) id = randomHex(4);
  taken.add(id);
  const required = raw.type === 'items' || raw.type === 'totals';
  return {
    id, type: raw.type, print: required ? 'both' : pick(raw.print, ['both', 'screen', 'thermal'], 'both', 'print setting'),
    align: pick(raw.align, ['left', 'center', 'right'], 'left', 'alignment'), pad: int(raw.pad, 0, 24, 4, 'Padding'), bg: color(raw.bg, ''),
    ...TYPES[raw.type](raw),
  };
}

function cleanV2(raw) {
  const page = raw.page && typeof raw.page === 'object' ? raw.page : {};
  if (!Array.isArray(raw.blocks) || raw.blocks.length < 1 || raw.blocks.length > MAX_BLOCKS) fail(400, `A bill needs 1 to ${MAX_BLOCKS} blocks.`);
  const taken = new Set();
  const blocks = raw.blocks.map(b => cleanBlock(b, taken));
  const count = (type) => blocks.filter(b => b.type === type).length;
  if (count('items') !== 1 || count('totals') !== 1) fail(400, 'A bill needs exactly one items block and one totals block.');
  return {
    v: 2, paper: pick(raw.paper, ['58mm', '80mm'], '58mm', 'paper'),
    page: {
      font: pick(page.font, FONTS, 'mono', 'font'), size: int(page.size, 10, 16, 12, 'Text size'),
      color: color(page.color, '#111827'), bg: color(page.bg, '#ffffff'), accent: color(page.accent, '#f97316'),
    },
    blocks,
  };
}

/** The old fixed-settings style as a block stack. Values are checked by cleanV2 afterwards. */
function fromV1(s) {
  const labels = s.labels && typeof s.labels === 'object' ? s.labels : {};
  const band = s.header !== 'plain';
  const align = s.align === 'left' ? 'left' : 'center';
  const rule = s.divider && s.divider !== 'none' ? [{ type: 'divider', line: s.divider }] : [];
  return {
    paper: s.paper,
    page: { font: s.font, size: s.size, accent: s.accent },
    blocks: [
      ...(s.logo === false ? [] : [{ type: 'logo', align, bg: band ? s.accent : '' }]),
      { type: 'restaurant', align, bg: band ? s.accent : '', color: band ? '#ffffff' : '' },
      { type: 'meta', align, layout: 'row' },
      ...rule,
      { type: 'items', labels: { item: labels.item, qty: labels.qty, price: labels.price, total: labels.total } },
      { type: 'totals', labels: { subtotal: labels.subtotal, tax: labels.tax, grand: labels.grand } },
      ...rule,
      { type: 'text', text: '{{footer}}', align: 'center', size: 11 },
    ],
  };
}

/** @param raw a spec from the root console (version 2, or an old version 1). Throws 400 for anything else. */
function cleanSpec(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail(400, 'The style is missing.');
  return cleanV2(raw.v === 2 ? raw : fromV1(raw));
}

/** A stored spec as version 2 (null when unreadable). Old rows are converted here, nothing in the database is rewritten. */
function readSpec(json) {
  const raw = parseJson(json, null);
  if (!raw || typeof raw !== 'object') return null;
  try { return raw.v === 2 ? raw : cleanV2(fromV1(raw)); } catch (_) { return null; }
}

module.exports = { cleanSpec, readSpec, ASSET_RE };