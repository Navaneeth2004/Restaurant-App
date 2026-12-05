'use strict';
const central = require('../../db/central');

const list = () => central.prepare('SELECT * FROM bill_styles ORDER BY created_at, slug').all();
const bySlug = (slug) => central.prepare('SELECT * FROM bill_styles WHERE slug = ?').get(slug);
const insert = (s) => central.prepare(`
  INSERT INTO bill_styles (slug, name, description, spec_json, price, published, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)`)
  .run(s.slug, s.name, s.description, s.specJson, s.price, s.published ? 1 : 0, s.now, s.now);
const update = (slug, s, now) => central.prepare(`
  UPDATE bill_styles SET name = ?, description = ?, spec_json = ?, price = ?, published = ?, updated_at = ? WHERE slug = ?`)
  .run(s.name, s.description, s.specJson, s.price, s.published ? 1 : 0, now, slug);
const remove = (slug) => central.transaction(() => {
  central.prepare('DELETE FROM bill_style_rules WHERE style = ?').run(slug);
  central.prepare('DELETE FROM bill_styles WHERE slug = ?').run(slug);
})();

const allRules = () => central.prepare('SELECT style, target, mode FROM bill_style_rules ORDER BY style, target').all();
/** Every rule that names one of these targets (for example the restaurant itself and its subscription). */
const rulesFor = (targets) => central.prepare(
  'SELECT style, target, mode FROM bill_style_rules WHERE target IN (SELECT value FROM json_each(?))').all(JSON.stringify(targets));
const replaceRules = (style, rows) => central.transaction(() => {
  central.prepare('DELETE FROM bill_style_rules WHERE style = ?').run(style);
  const stmt = central.prepare('INSERT INTO bill_style_rules (style, target, mode) VALUES (?,?,?)');
  rows.forEach(r => stmt.run(style, r.target, r.mode));
})();

module.exports = { list, bySlug, insert, update, remove, allRules, rulesFor, replaceRules };
