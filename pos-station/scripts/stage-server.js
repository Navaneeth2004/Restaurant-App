'use strict';
/**
 * Gathers what the installed program carries to run the POS on a restaurant's PC: the backend (production packages only), the built
 * screens, and a copy of the Node.js that is running this script (the packages are built for exactly this version).
 * Run by `npm run dist`; the result is build-server/, which electron-builder puts into the installer.
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const repo = path.join(__dirname, '..', '..');
const out = path.join(__dirname, '..', 'build-server');
const run = (cmd, cwd) => execSync(cmd, { cwd, stdio: 'inherit' });

const major = Number(process.versions.node.split('.')[0]);
if (major < 18) throw new Error(`Node 18 or newer is needed to build (this is ${process.version}).`);

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(path.join(out, 'backend'), { recursive: true });

console.log('[stage] backend');
const skip = new Set(['node_modules', 'data', 'pos-backups', 'tests', '.env']);
for (const name of fs.readdirSync(path.join(repo, 'backend'))) {
  if (skip.has(name)) continue;
  fs.cpSync(path.join(repo, 'backend', name), path.join(out, 'backend', name), { recursive: true });
}
run('npm ci --omit=dev', path.join(out, 'backend'));

console.log('[stage] screens');
const build = path.join(repo, 'frontend', 'build');
if (!fs.existsSync(path.join(build, 'index.html'))) {
  console.log('[stage] the screens are not built yet: building them (1-2 minutes)');
  run('npm install --legacy-peer-deps', path.join(repo, 'frontend'));
  run('npm run build', path.join(repo, 'frontend'));
}
fs.cpSync(build, path.join(out, 'frontend', 'build'), { recursive: true });

console.log('[stage] node');
fs.copyFileSync(process.execPath, path.join(out, 'node.exe'));
fs.writeFileSync(path.join(out, 'VERSION.txt'), `node ${process.version}\nstaged ${new Date().toISOString()}\n`);
console.log(`[stage] done: ${out}`);
