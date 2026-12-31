'use strict';
/**
 * After `npm run dist`: writes dist/latest.json for the installer just built, and uploads both files as a GitHub release.
 *   npm run release -- "What is new, in one sentence"            builds latest.json and uploads
 *   npm run release -- "What is new" --dry                       builds latest.json and only shows what would be uploaded
 * The repo is "releaseRepo" in package.json (a public repo that holds only installers). Uploading needs GitHub's `gh` program, signed in once.
 * Every restaurant looks at "updateUrl" in package.json: https://github.com/<repo>/releases/latest/download
 */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const pkg = require('../package.json');

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const notes = args.find(a => !a.startsWith('--')) || '';
const file = pkg.build.artifactName.replace('${version}', pkg.version);
const installer = path.join(__dirname, '..', 'dist', file);
if (!fs.existsSync(installer)) { console.error(`Not found: ${installer}\nRun "npm run dist" first.`); process.exit(1); }

const bytes = fs.statSync(installer).size;
const sha256 = crypto.createHash('sha256').update(fs.readFileSync(installer)).digest('hex');
const list = path.join(__dirname, '..', 'dist', 'latest.json');
fs.writeFileSync(list, `${JSON.stringify({ version: pkg.version, file, sha256, bytes, notes }, null, 2)}\n`);
console.log(`Wrote ${list}`);

const repo = pkg.releaseRepo;
if (!repo) { console.log('"releaseRepo" in package.json is empty, so nothing is uploaded. Upload latest.json and the installer yourself to the update address.'); process.exit(0); }
const tag = `v${pkg.version}`;
const gh = (...a) => execFileSync('gh', a, { stdio: 'inherit' });
if (dry) { console.log(`Dry run: would upload to ${repo} as ${tag}:\n  ${installer}\n  ${list}`); process.exit(0); }
try { execFileSync('gh', ['--version'], { stdio: 'ignore' }); } catch { console.error('GitHub\'s "gh" program is not installed or not signed in (gh auth login). The files are ready in dist/.'); process.exit(1); }
let exists = true;
try { execFileSync('gh', ['release', 'view', tag, '--repo', repo], { stdio: 'ignore' }); } catch { exists = false; }
if (exists) gh('release', 'upload', tag, installer, list, '--clobber', '--repo', repo);
else gh('release', 'create', tag, installer, list, '--repo', repo, '--title', `POS Station ${pkg.version}`, '--notes', notes || `POS Station ${pkg.version}`);
console.log(`Released ${tag}. Restaurants will be offered it at their next check.`);
