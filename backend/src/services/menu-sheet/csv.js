'use strict';
/** Reads CSV text into rows of cells. Handles quotes, commas and line breaks inside quotes, a BOM, and the ; or tab separators some Excel setups use. */

const DELIMITERS = [',', ';', '\t'];

/** The separator the header line uses most. */
function delimiterOf(text) {
  const head = text.split(/\r?\n/, 1)[0] || '';
  return DELIMITERS.map(d => [d, head.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
}

/** @returns string[][] (an empty line gives an empty row, so row numbers stay the same as in the file) */
function parseCsv(input) {
  const text = String(input).replace(/^\uFEFF/, '');
  const delim = delimiterOf(text);
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') quoted = false; else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.map(r => (r.length === 1 && r[0] === '' ? [] : r));
}

module.exports = { parseCsv };
