'use strict';
/** Bill styles moved into each restaurant's own database (tenant migration 007): the central copies are gone. */
module.exports = (db) => db.exec(`
  DROP TABLE IF EXISTS bill_style_rules;
  DROP TABLE IF EXISTS bill_styles;
  DROP TABLE IF EXISTS bill_assets;
`);
