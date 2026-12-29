'use strict';
/**
 * The print helper's Windows installer, kept in HELPER_DIR (not in git: it is large). The newest "...Setup x.y.z.exe" there is the one offered
 * for download and to helpers that ask whether an update exists. The installer holds no secret: a helper does nothing until a restaurant's
 * admin makes a pairing code for it, and that is only possible while the restaurant's plan includes the print helper.
 */
const fs = require('fs');
const path = require('path');
const cfg = require('../../config/env');

const NAME = /Setup[ -]+(\d+(?:\.\d+){0,3})\.exe$/i;
const parts = (v) => String(v).split('.').map(n => parseInt(n, 10) || 0);

/** > 0 when version a is newer than b */
function compare(a, b) {
  const x = parts(a), y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
  return 0;
}

/** @returns { file, path, version, bytes } of the newest installer, or null when none has been put there */
function latest() {
  let names;
  try { names = fs.readdirSync(cfg.HELPER_DIR); } catch { return null; }
  const found = names.map(n => ({ n, m: NAME.exec(n) })).filter(x => x.m).sort((a, b) => compare(b.m[1], a.m[1]))[0];
  if (!found) return null;
  const full = path.join(cfg.HELPER_DIR, found.n);
  try { return { file: found.n, path: full, version: found.m[1], bytes: fs.statSync(full).size }; } catch { return null; }
}

const info = () => { const l = latest(); return l ? { available: true, version: l.version, bytes: l.bytes, file: l.file } : { available: false }; };

module.exports = { latest, info, compare };
