'use strict';
/** Opens a root export file (decrypting it when needed) and checks it is one. Shared by the import and its preview. */
const AdmZip = require('adm-zip');
const { fail } = require('../../lib/http');
const { decryptBuffer } = require('../../lib/pos-crypto');
const { FORMAT, VERSION } = require('./export-archive');

const MAX_ENTRIES = 50000;

function openZip(buffer) {
  let zip;
  try { zip = new AdmZip(buffer); } catch (_) { return fail(400, 'That is not a valid export file.'); }
  if (zip.getEntries().length > MAX_ENTRIES) fail(400, 'The export has too many files.');
  return zip;
}

function readJson(zip, name, fallback) {
  const entry = zip.getEntry(name);
  if (!entry) return fallback;
  try { return JSON.parse(entry.getData().toString('utf8')); } catch (_) { return fail(400, `${name} is not valid.`); }
}

const rowsOf = (zip, name) => { const v = readJson(zip, name, []); return Array.isArray(v) ? v.filter(r => r && typeof r === 'object') : []; };

/** @returns { zip, manifest }. Throws 400 for a wrong passphrase, a damaged file or a file that is not a POS export. */
async function openExport(buffer, passphrase) {
  const zip = openZip(await decryptBuffer(buffer, passphrase));
  const manifest = readJson(zip, 'manifest.json', null);
  if (!manifest || manifest.format !== FORMAT || manifest.version !== VERSION) fail(400, 'That is not a POS export file (or it is from a newer version).');
  return { zip, manifest };
}

module.exports = { openExport, rowsOf };
