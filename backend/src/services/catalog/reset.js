'use strict';
/**
 * Factory reset of ONE restaurant: orders, photos, menu, bill styles, tables and settings. Staff accounts, the log of deleted
 * records and the invoice counter are kept (so invoice numbers are never reused and deletions stay accountable).
 */
const db = require('../../db/tenant');
const tx = require('../../db/tenant/tx');
const seed = require('../../db/tenant/seed');
const { fail } = require('../../lib/http');
const orders = require('../../repositories/orders/orders.repo');
const printJobs = require('../../repositories/orders/print-jobs.repo');
const ingredients = require('../../repositories/inventory/ingredients.repo');
const recipeLines = require('../../repositories/inventory/recipes.repo');
const orderItems = require('../../repositories/orders/order-items.repo');
const sessions = require('../../repositories/staff/staff-sessions.repo');
const tables = require('../../repositories/catalog/tables.repo');
const menu = require('../../repositories/catalog/menu.repo');
const categories = require('../../repositories/catalog/categories.repo');
const files = require('../files/paths');
const billStyles = require('../billstyles/styles');

const CONFIRM_PHRASE = 'RESET EVERYTHING';

function factoryReset(rid, confirm) {
  if (confirm !== CONFIRM_PHRASE) fail(400, 'Confirmation phrase incorrect');
  tx(() => {
    orderItems.removeAll();
    orders.deleteAll();
    printJobs.deleteAll();
    ingredients.deleteAll();
    recipeLines.deleteAll();
    sessions.removeAll();
    tables.deleteAll();
    menu.deleteAll();
    categories.deleteAll();
    billStyles.removeAll();
    seed.seedTables(db);
    seed.seedCategories(db);
    seed.applySettings(db, { overwrite: true, except: ['restaurant_name'] });
  });
  files.clearUploads(rid);
  return 'Factory reset complete. Orders, photos, menu, bill styles, tables and settings were reset. Staff accounts, the deleted-records log and invoice numbering were kept.';
}

module.exports = { factoryReset };
