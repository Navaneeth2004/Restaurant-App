'use strict';
/** Ingredient units. Stock is kept in whole base units (g, ml, pieces); `unit` is how it is typed and shown. */
const FACTOR = { kg: 1000, g: 1, l: 1000, ml: 1, pcs: 1 };
const UNITS = Object.keys(FACTOR);
const MAX_BASE = 1e9;

const isUnit = (u) => Object.prototype.hasOwnProperty.call(FACTOR, u);
/** typed amount in `unit` -> whole base units, or null when not a finite number */
const toBase = (amount, unit) => { const n = Number(amount); return Number.isFinite(n) ? Math.round(n * FACTOR[unit]) : null; };
/** whole base units -> amount in `unit` (at most 3 decimals) */
const fromBase = (base, unit) => Math.round((base / FACTOR[unit]) * 1000) / 1000;

module.exports = { UNITS, MAX_BASE, isUnit, toBase, fromBase };
