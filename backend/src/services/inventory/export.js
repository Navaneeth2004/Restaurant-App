'use strict';
/** Inventory files for the accountant: the stock list with value, the movement ledger, and wastage (CSV or JSON). */
const { fail } = require('../../lib/http');
const { localDMY, localTimeOf } = require('../../lib/local-time');
const { row } = require('../billing/revenue-csv');
const stock = require('./analytics');
const { fromBase } = require('../../lib/units');
const repo = require('../../repositories/inventory/ingredients.repo');
const settings = require('../../repositories/catalog/settings.repo');

const TYPES = ['stock', 'ledger', 'wastage'];
const REASON = { opening: 'Opening stock', purchase: 'Received', wastage: 'Wastage', stocktake: 'Stocktake', adjustment: 'Adjustment' };

function stockFile() {
  const items = repo.list().map(i => {
    const amount = fromBase(i.stock, i.unit);
    return { name: i.name, unit: i.unit, stock: amount, cost: i.cost, value: Math.round(amount * i.cost * 100) / 100, low_level: fromBase(i.low_level, i.unit), status: i.stock <= 0 ? 'Out' : i.stock <= i.low_level ? 'Low' : 'OK' };
  });
  const csv = [row('Ingredient', 'Unit', 'In stock', 'Cost per unit', 'Value', 'Low at', 'Status'),
    ...items.map(i => row(i.name, i.unit, i.stock, i.cost.toFixed(2), i.value.toFixed(2), i.low_level, i.status)),
    row('Total value', '', '', '', items.reduce((s, i) => s + i.value, 0).toFixed(2))];
  return { items, csv: csv.join('\r\n') };
}

function ledgerFile(q, only) {
  const offset = q.offset;
  const out = stock.ledger({ ...q, reason: only || q.reason, page: 1 });
  let rows = out.rows;
  for (let p = 2; rows.length < out.total && p < 200; p++) rows = rows.concat(stock.ledger({ ...q, reason: only || q.reason, page: p }).rows);
  const csv = [row('Date', 'Time', 'Ingredient', 'Type', 'Amount', 'Unit', 'Price per unit', 'Value', 'Supplier', 'Note', 'By'),
    ...rows.map(m => row(localDMY(m.at, offset), localTimeOf(m.at, offset), m.name, REASON[m.reason], m.quantity, m.unit, m.price.toFixed(2), m.value.toFixed(2), m.supplier, m.note, m.by))];
  return { items: rows, csv: csv.join('\r\n') };
}

/** @returns { filename, csv, json } */
function create(type, q) {
  if (!TYPES.includes(type)) fail(400, 'Choose stock, ledger or wastage.');
  const file = type === 'stock' ? stockFile() : ledgerFile(q, type === 'wastage' ? 'wastage' : undefined);
  const name = (settings.get('restaurant_name') || 'restaurant').replace(/[^\w-]+/g, '_');
  return { filename: `${name}_inventory_${type}_${new Date().toISOString().slice(0, 10)}`, csv: `\uFEFF${file.csv}`, json: file.items };
}

module.exports = { create };
