'use strict';
/**
 * After `npm run dist`: writes dist/latest.json for the installer just built. Upload latest.json and the installer to the update address
 * (package.json "updateUrl"); every POS Station that runs the POS on its own computer then offers the update.
 *   node scripts/release.js "What is new, in one sentence"
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const pkg = require('../package.json');

const file = pkg.build.artifactName.replace('${version}', pkg.version);
const installer = path.join(__dirname, '..', 'dist', file);
if (!fs.existsSync(installer)) { console.error(`Not found: ${installer}\nRun "npm run dist" first.`); process.exit(1); }
const bytes = fs.statSync(installer).size;
const sha256 = crypto.createHash('sha256').update(fs.readFileSync(installer)).digest('hex');
const list = path.join(__dirname, '..', 'dist', 'latest.json');
fs.writeFileSync(list, `${JSON.stringify({ version: pkg.version, file, sha256, bytes, notes: process.argv[2] || '' }, null, 2)}\n`);
console.log(`Wrote ${list}\nUpload these two files to ${pkg.updateUrl || '(set "updateUrl" in package.json first)'}:\n  ${file}\n  latest.json`);
