'use strict';
const db = require('../../db/tenant');

const list = () => db.prepare('SELECT * FROM bill_styles ORDER BY created_at, slug').all();
const bySlug = (slug) => db.prepare('SELECT * FROM bill_styles WHERE slug = ?').get(slug);
const count = () => db.prepare('SELECT COUNT(*) AS c FROM bill_styles').get().c;
const insert = (s) => db.prepare('INSERT INTO bill_styles (slug, name, description, spec_json, created_at, updated_at) VALUES (?,?,?,?,?,?)')
  .run(s.slug, s.name, s.description, s.specJson, s.now, s.now);
const update = (slug, s, now) => db.prepare('UPDATE bill_styles SET name = ?, description = ?, spec_json = ?, updated_at = ? WHERE slug = ?')
  .run(s.name, s.description, s.specJson, now, slug);
const remove = (slug) => db.prepare('DELETE FROM bill_styles WHERE slug = ?').run(slug);
const deleteAll = () => db.prepare('DELETE FROM bill_styles').run();

module.exports = { list, bySlug, count, insert, update, remove, deleteAll };
