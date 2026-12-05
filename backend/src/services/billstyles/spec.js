'use strict';
/**
 * A bill style is DATA, never code: a small spec the one trusted bill renderer draws. It can change the look and the
 * wording, but never the figures (tax, totals, GSTIN and invoice number are always printed by the app).
 */
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');

const CHOICES = {
  paper: ['58mm', '80mm'],
  font: ['mono', 'sans', 'serif'],
  align: ['left', 'center'],
  divider: ['dashed', 'solid', 'dotted', 'none'],
  header: ['band', 'plain'],
};
const DEFAULT_LABELS = { item: 'Item', qty: 'Qty', price: 'Price', total: 'Total', subtotal: 'Subtotal', tax: 'GST', grand: 'Total' };
const HEX = /^#[0-9a-f]{6}$/i;
const LABEL_MAX = 16;

function choice(raw, key) {
  if (!CHOICES[key].includes(raw)) fail(400, `Choose a valid ${key}.`);
  return raw;
}

/** @returns the cleaned spec (blank labels fall back to the standard wording). Throws 400 for anything else. */
function cleanSpec(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail(400, 'The style is missing.');
  const size = Number(raw.size);
  if (!Number.isInteger(size) || size < 10 || size > 16) fail(400, 'Text size must be a whole number from 10 to 16.');
  if (!HEX.test(String(raw.accent))) fail(400, 'The accent colour must look like #f97316.');
  const given = raw.labels && typeof raw.labels === 'object' ? raw.labels : {};
  const labels = Object.fromEntries(Object.entries(DEFAULT_LABELS).map(([key, standard]) => [key, clip(given[key], LABEL_MAX) || standard]));
  return {
    paper: choice(raw.paper, 'paper'), font: choice(raw.font, 'font'), size, align: choice(raw.align, 'align'),
    logo: raw.logo === true, divider: choice(raw.divider, 'divider'), header: choice(raw.header, 'header'),
    accent: String(raw.accent).toLowerCase(), labels,
  };
}

module.exports = { cleanSpec };
