'use strict';
/**
 * Adds menu items from a spreadsheet (.csv or .xlsx). A preview says what would be added and what cannot be and why; nothing is written until
 * the same file is sent again to import. Existing categories and items are never changed: an item already on the menu is skipped.
 */
const { fail } = require('../../lib/http');
const categories = require('../../repositories/catalog/categories.repo');
const menu = require('../../repositories/catalog/menu.repo');
const optionsRepo = require('../../repositories/catalog/menu-options.repo');
const { importMenu } = require('../backup/menu-import');
const { parseCsv } = require('./csv');
const { readXlsx } = require('./xlsx');
const { readItems } = require('./rows');

const MAX_SHOWN = 100;

const isSheet = (file) => /\.(csv|xlsx)$/i.test(file.originalname || '');

function tableOf(file) {
  if (/\.xlsx$/i.test(file.originalname)) return readXlsx(file.buffer);
  if (/\.csv$/i.test(file.originalname)) return parseCsv(file.buffer.toString('utf8'));
  return fail(400, 'Choose a .csv or .xlsx file.');
}

function analyse(file) {
  const cats = new Map(categories.list().map(c => [c.name.toLowerCase(), c.id]));
  const have = {
    categories: new Set(cats.keys()),
    groups: new Set(optionsRepo.groups().map(g => g.name.toLowerCase())),
    exists: (category, name) => cats.has(category.toLowerCase()) && menu.existsByName(name, cats.get(category.toLowerCase())),
  };
  const read = readItems(tableOf(file), have);
  if (read.fail) fail(400, read.fail);
  return read;
}

const report = (r) => ({
  items_to_add: r.items.length, new_categories: r.categories, skipped_count: r.skipped.length, warnings_count: r.warnings.length,
  skipped: r.skipped.slice(0, MAX_SHOWN), warnings: r.warnings.slice(0, MAX_SHOWN),
});

/** What importing the file would do. Writes nothing. */
const preview = (file) => report(analyse(file));

/** Adds the items that can be added. @returns the preview figures plus what was really added */
async function importSheet(rid, file) {
  const r = analyse(file);
  const done = await importMenu(rid, { body: { categories: r.categories.map(name => ({ name })), items: r.items } });
  return { ...report(r), ...done };
}

module.exports = { preview, importSheet, isSheet };
