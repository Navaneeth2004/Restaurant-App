'use strict';
/** Running a program, and asking a Windows administrator for a yes ("Do you want to allow this app to make changes?"). */
const { execFile } = require('child_process');

/** @param options { env: extra environment variables, timeout: ms } */
const exec = (file, args, { env, timeout = 60000 } = {}) => new Promise((resolve) => {
  execFile(file, args, { windowsHide: true, timeout, maxBuffer: 20 * 1024 * 1024, env: env ? { ...process.env, ...env } : undefined }, (error, stdout, stderr) => resolve({ code: error ? (typeof error.code === 'number' ? error.code : 1) : 0, stdout: String(stdout || ''), stderr: String(stderr || '') }));
});

/** True when the person said yes to the Windows prompt (a standard account must type an administrator's password there). */
async function approved(run = exec) {
  const r = await run('powershell', ['-NoProfile', '-Command',
    "try { Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-Command','exit 0' } catch { exit 1 }"]);
  return r.code === 0;
}

module.exports = { exec, approved };
