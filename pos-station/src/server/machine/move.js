'use strict';
/**
 * Moving the restaurant to another computer: all of the POS's data (the accounts, every restaurant's database, the photos) as one zip,
 * and the way back in on the new computer. The POS must be stopped while this runs, so the files are complete.
 * Nothing is ever deleted here: what was on the computer before goes to a "before-move" folder next to it.
 */
const fs = require('fs');
const path = require('path');
const { exec } = require('./elevate');

const HOUR = 3600000;
const POWERSHELL = (script) => ['-NoProfile', '-NonInteractive', '-Command', `$ErrorActionPreference='Stop'; Add-Type -AssemblyName System.IO.Compression.FileSystem; ${script}`];

// the folder and file names travel in environment variables, never inside the command text
const PACK = "[IO.Compression.ZipFile]::CreateFromDirectory($env:MOVE_FROM, $env:MOVE_TO, [IO.Compression.CompressionLevel]::Optimal, $false)";
const NAMES = "$z=[IO.Compression.ZipFile]::OpenRead($env:MOVE_ZIP); try { $z.Entries | ForEach-Object { $_.FullName } | ConvertTo-Json -Compress } finally { $z.Dispose() }";
const UNPACK = `$z=[IO.Compression.ZipFile]::OpenRead($env:MOVE_ZIP); try {
  $root=[IO.Path]::GetFullPath($env:MOVE_TO).TrimEnd('\\')+'\\'
  foreach ($e in $z.Entries) {
    $t=[IO.Path]::GetFullPath([IO.Path]::Combine($env:MOVE_TO, $e.FullName))
    if (-not $t.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) { throw 'The file holds a path outside the folder.' }
    if ($e.FullName.EndsWith('/') -or $e.FullName.EndsWith('\\')) { [void][IO.Directory]::CreateDirectory($t) }
    else { [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($t)); [IO.Compression.ZipFileExtensions]::ExtractToFile($e, $t, $true) }
  }
} finally { $z.Dispose() }`;

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));
/** Windows (and virus scanners) may hold a folder for a moment after a program closed: try again a few times. */
async function rename(from, to) {
  for (let tries = 0; ; tries++) {
    try { return fs.renameSync(from, to); } catch (e) { if (tries >= 20 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e; await sleep(250); }
  }
}

const stamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);

/** One zip of the data folder. @returns the zip's path */
async function pack({ dataDir, outDir, name = 'POS-move', run = exec }) {
  if (!fs.existsSync(path.join(dataDir, 'accounts.db'))) throw new Error('There is no restaurant data on this computer to move.');
  fs.mkdirSync(outDir, { recursive: true });
  const out = path.join(outDir, `${name}-${stamp()}.zip`);
  const r = await run('powershell', POWERSHELL(PACK), { env: { MOVE_FROM: dataDir, MOVE_TO: out }, timeout: 2 * HOUR });
  if (r.code !== 0 || !fs.existsSync(out)) { fs.rmSync(out, { force: true }); throw new Error('The file could not be made. Check that the folder has enough free space.'); }
  return out;
}

/** The names inside a zip, after checking that it really is one of these files and holds nothing outside its own folder. */
async function inspect(zip, run = exec) {
  if (!zip || !fs.existsSync(zip)) throw new Error('That file was not found.');
  const r = await run('powershell', POWERSHELL(NAMES), { env: { MOVE_ZIP: zip }, timeout: 120000 });
  let names;
  try { names = [].concat(JSON.parse(r.stdout || '[]')); } catch { names = []; }
  if (r.code !== 0 || !names.length) throw new Error('That is not a file made by "Move to another computer".');
  const flat = names.map(n => String(n).replace(/\\/g, '/'));
  if (flat.some(n => n.startsWith('/') || /^[a-z]:/i.test(n) || n.split('/').includes('..'))) throw new Error('That file is not safe to open.');
  if (!flat.includes('accounts.db')) throw new Error('That is not a file made by "Move to another computer".');
  return flat;
}

/**
 * Puts the data from a zip in place of the data folder. It is unpacked beside the folder first, so a bad or half-finished file changes nothing;
 * what was there before is kept in "<folder>.before-move-<time>".
 * @returns { keptAt } where the old data is, or '' when there was none
 */
async function unpack({ zip, dataDir, run = exec }) {
  await inspect(zip, run);
  const incoming = `${dataDir}.incoming-${stamp()}`;
  fs.rmSync(incoming, { recursive: true, force: true });
  fs.mkdirSync(incoming, { recursive: true });
  const r = await run('powershell', POWERSHELL(UNPACK), { env: { MOVE_ZIP: zip, MOVE_TO: incoming }, timeout: 2 * HOUR });
  if (r.code !== 0 || !fs.existsSync(path.join(incoming, 'accounts.db'))) { fs.rmSync(incoming, { recursive: true, force: true }); throw new Error('The file could not be opened. It may be damaged: make it again on the old computer.'); }
  let keptAt = '';
  if (fs.existsSync(dataDir)) { keptAt = `${dataDir}.before-move-${stamp()}`; await rename(dataDir, keptAt); }
  await rename(incoming, dataDir);
  return { keptAt };
}

module.exports = { pack, inspect, unpack };
