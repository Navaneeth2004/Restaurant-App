'use strict';
/**
 * Reads the first sheet of an .xlsx file into rows of text. An .xlsx is a zip of XML files: the cells are in xl/worksheets/sheetN.xml and
 * text is kept once in xl/sharedStrings.xml. Only values are read: formulas, styles and pictures are ignored.
 */
const AdmZip = require('adm-zip');
const { fail } = require('../../lib/http');

const MAX_XML = 40 * 1024 * 1024;
const MAX_ROWS = 6000;
const MAX_COLUMNS = 60;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unescapeXml = (s) => s.replace(/&(#x?[0-9a-f]+|amp|lt|gt|quot|apos);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return ENTITIES[e.toLowerCase()] ?? m;
});

/** The text of every <t> in a piece of XML (a cell can hold several runs of rich text). */
const textOf = (xml) => [...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map(m => unescapeXml(m[1])).join('');

function entryText(zip, name) {
  const e = zip.getEntry(name);
  if (!e) return null;
  if (e.header.size > MAX_XML) fail(400, 'The spreadsheet is too large.');
  return e.getData().toString('utf8');
}

const sharedStrings = (zip) => {
  const xml = entryText(zip, 'xl/sharedStrings.xml');
  return xml ? [...xml.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>/g)].map(m => textOf(m[1])) : [];
};

/** The file name of the first sheet in the workbook (sheet1.xml unless the workbook says otherwise). */
function firstSheet(zip) {
  const wb = entryText(zip, 'xl/workbook.xml');
  const rels = entryText(zip, 'xl/_rels/workbook.xml.rels');
  const id = wb && (wb.match(/<sheet\b[^>]*\br:id="([^"]+)"/) || [])[1];
  if (id && rels) {
    const rel = [...rels.matchAll(/<Relationship\b[^>]*>/g)].map(m => m[0]).find(r => new RegExp(`\\bId="${id}"`).test(r));
    const target = rel && (rel.match(/\bTarget="([^"]+)"/) || [])[1];
    if (target) return target.replace(/^\/?(xl\/)?/, 'xl/');
  }
  const names = zip.getEntries().map(e => e.entryName).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
  return names.sort((a, b) => parseInt(a.replace(/\D/g, ''), 10) - parseInt(b.replace(/\D/g, ''), 10))[0];
}

/** "C" -> 2, "AA" -> 26 */
const columnOf = (ref) => [...ref.replace(/\d/g, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

function cellValue(attrs, inner, shared) {
  const type = (attrs.match(/\bt="([^"]+)"/) || [])[1];
  if (type === 'inlineStr') return textOf(inner);
  const v = (inner.match(/<v>([\s\S]*?)<\/v>/) || [])[1];
  if (v === undefined) return '';
  if (type === 's') return shared[parseInt(v, 10)] ?? '';
  if (type === 'str' || type === 'e') return unescapeXml(v);
  if (type === 'b') return v === '1' ? 'TRUE' : 'FALSE';
  const n = Number(v);
  return Number.isFinite(n) ? String(Math.round(n * 1e6) / 1e6) : unescapeXml(v);
}

/** @returns string[][] (a row the sheet leaves out gives an empty row, so row numbers stay the same as in Excel) */
function readXlsx(buffer) {
  let zip;
  try { zip = new AdmZip(buffer); } catch (_) { return fail(400, 'That is not a valid Excel file.'); }
  const sheet = firstSheet(zip);
  const xml = sheet && entryText(zip, sheet);
  if (!xml) fail(400, 'That Excel file has no sheet to read.');
  const shared = sharedStrings(zip);
  const rows = [];
  for (const m of xml.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const at = parseInt((m[1].match(/\br="(\d+)"/) || [])[1] || String(rows.length + 1), 10) - 1;
    if (at >= MAX_ROWS) fail(400, `The sheet has more than ${MAX_ROWS} rows.`);
    const cells = [];
    for (const c of (m[2] || '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = (c[1].match(/\br="([A-Z]+\d+)"/) || [])[1];
      const col = ref ? columnOf(ref) : cells.length;
      if (col >= MAX_COLUMNS) continue;
      cells[col] = cellValue(c[1], c[2] || '', shared);
    }
    rows[at] = Array.from(cells, v => v ?? '');
  }
  return Array.from(rows, r => r ?? []);
}

module.exports = { readXlsx };
