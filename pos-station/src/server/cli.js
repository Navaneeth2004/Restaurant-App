'use strict';
/** Runs the server's own admin tool (scripts/admin.js) and reads its answer. Used for making the owner, backups, restores and status. */
const { spawn } = require('child_process');

/** @returns Promise<{ code, stdout, stderr }> */
/** @param options.input text sent to the tool's stdin (for secrets: a command line can be read by every program on the PC) */
function run({ nodeExe, adminJs, cwd, env }, args, { timeoutMs = 120000, spawnFn = spawn, input } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawnFn(nodeExe, [adminJs, ...args], { cwd, env, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = ''; let stderr = '';
    const timer = setTimeout(() => { child.kill(); reject(new Error('The server tool took too long and was stopped.')); }, timeoutMs);
    child.stdout.on('data', (d) => { stdout += d; });
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (e) => { clearTimeout(timer); reject(e); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ code, stdout, stderr }); });
    child.stdin.on('error', () => { /* the tool ended before reading: its exit code says why */ });
    child.stdin.end(input === undefined ? '' : input);
  });
}

/** Runs a command that prints one line of JSON. A failing command throws with its own message. */
async function json(setup, args, options) {
  const r = await run(setup, args, options);
  if (r.code !== 0) throw new Error((r.stderr.trim().split('\n').pop() || r.stdout.trim().split('\n').pop() || 'The server tool failed.').trim());
  const line = r.stdout.trim().split('\n').pop();
  try { return JSON.parse(line); } catch { throw new Error('The server tool gave an answer that could not be read.'); }
}

module.exports = { run, json };
