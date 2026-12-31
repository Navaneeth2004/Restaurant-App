'use strict';
/**
 * Finding and fetching a newer POS Station installer, for a restaurant that runs the POS on its own computer. No Electron in here.
 * The update address holds two things: latest.json (version, file name, sha256, size, notes) and the installer file it names.
 * The file is used only when its size and sha256 match latest.json, so a damaged or half-finished download is never run.
 * latest.json may also say "moved": a new address to use from now on (one step only, and only when that address answers with a proper list).
 */
const crypto = require('crypto');
const fs = require('fs');
const { Readable } = require('stream');
const { pipeline } = require('stream/promises');

const VERSION = /^\d+(\.\d+){1,3}$/;
const FILE = /^[\w .()-]+\.exe$/i;
const parts = (v) => String(v).split('.').map(n => parseInt(n, 10) || 0);

/** > 0 when version a is newer than b */
function compare(a, b) {
  const x = parts(a), y = parts(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
  return 0;
}

/** The update address as a base URL (https, or http on this computer for tests), or '' when updates are not set up. */
function baseOf(address) {
  const text = String(address || '').trim().replace(/\/+$/, '');
  if (!text) return '';
  let url;
  try { url = new URL(text); } catch { throw new Error('The update address is not a web address.'); }
  const here = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && here)) throw new Error('The update address must start with https://');
  return url.href.replace(/\/+$/, '');
}

const fileUrl = (base, file) => `${base}/${encodeURIComponent(file)}`;

/** The version list at one address. */
async function read(fetchImpl, base) {
  let res;
  try { res = await fetchImpl(`${base}/latest.json`, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } }); } catch { throw new Error('Could not reach the update server. Check the internet connection.'); }
  if (!res.ok) throw new Error('The update server did not give a version list.');
  let info;
  try { info = await res.json(); } catch { throw new Error('The update server\'s version list is not readable.'); }
  if (!info || !VERSION.test(String(info.version)) || !FILE.test(String(info.file)) || !/^[0-9a-f]{64}$/i.test(String(info.sha256))) throw new Error('The update server\'s version list is not complete.');
  return { version: String(info.version), file: info.file, sha256: info.sha256.toLowerCase(), bytes: Number(info.bytes) || 0, notes: String(info.notes || '').slice(0, 500), moved: String(info.moved || '') };
}

/** @returns { available, version, file, sha256, bytes, notes, from, movedTo } ('available' is false when this version is the newest; `from` is the address it was read at) */
async function check({ fetchImpl = fetch, address, current }) {
  const base = baseOf(address);
  if (!base) throw new Error('Automatic updates are not set up in this version.');
  let info = await read(fetchImpl, base); let from = base;
  if (info.moved) {
    let next = '';
    try { next = baseOf(info.moved); } catch { /* a pointer that is not a good address is ignored */ }
    if (next && next !== base) { try { info = await read(fetchImpl, next); from = next; } catch { /* the new place does not answer yet: stay here */ } }
  }
  return { ...info, available: compare(info.version, current) > 0, from, movedTo: from === base ? '' : from };
}

/** Downloads the installer to `dest` and checks it. A file that does not match is deleted and refused. */
async function download({ fetchImpl = fetch, address, info, dest, onProgress = () => {} }) {
  const base = baseOf(address);
  let res;
  try { res = await fetchImpl(fileUrl(base, info.file), { signal: AbortSignal.timeout(30 * 60000) }); } catch { throw new Error('The download was interrupted. Check the internet connection and try again.'); }
  if (!res.ok || !res.body) throw new Error('The update file could not be downloaded.');
  const hash = crypto.createHash('sha256'); let got = 0;
  const watch = async function* (source) { for await (const chunk of source) { hash.update(chunk); got += chunk.length; onProgress(got, info.bytes); yield chunk; } };
  try { await pipeline(Readable.fromWeb(res.body), watch, fs.createWriteStream(dest)); } catch { fs.rmSync(dest, { force: true }); throw new Error('The download was interrupted. Check the internet connection and try again.'); }
  if ((info.bytes && got !== info.bytes) || hash.digest('hex') !== info.sha256) { fs.rmSync(dest, { force: true }); throw new Error('The downloaded file is damaged, so it was not used. Try again in a few minutes.'); }
  return dest;
}

module.exports = { check, download, compare, baseOf };
