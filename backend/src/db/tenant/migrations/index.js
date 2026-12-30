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
];

module.exports = { migrate: (db) => runMigrations(db, MIGRATIONS), count: MIGRATIONS.length };
