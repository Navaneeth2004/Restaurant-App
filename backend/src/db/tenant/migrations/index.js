'use strict';
/** Tenant (per-restaurant) schema history. Add a NEW numbered file here for every schema change. */
const { runMigrations } = require('../../sqlite-utils');

const MIGRATIONS = [
  require('./001-baseline'),
  require('./002-hash-pins'),
  require('./003-invoices-and-session-activity'),
  require('./004-closed-at-and-invoice-log'),
  require('./005-kitchens'),
  require('./006-kitchen-pending'),
  require('./007-bill-styles'),
  require('./008-print-jobs'),
  require('./009-kitchen-kot'),
  require('./010-item-counts'),
  require('./011-ingredients'),
  require('./012-item-count-days'),
  require('./013-recipes'),
  require('./014-request-log'),
  require('./015-bill-events'),
  require('./016-bill-adjustments-variants-tax'),
  require('./017-supervisor-and-staff-names'),
  require('./018-shifts'),
  require('./019-credit-notes'),
  require('./020-open-min-and-codes'),
  require('./021-customer-accounts'),
  require('./022-price-lists'),
  require('./023-daily-prices'),
  require('./024-hold-and-fire'),
  require('./025-price-list-addons'),
  require('./026-shift-cash-in-out'),
  require('./027-push-subscriptions'),
];

module.exports = { migrate: (db) => runMigrations(db, MIGRATIONS), count: MIGRATIONS.length };
