'use strict';
/** The questions the supervisor asks about the computer: is a port taken, does the server answer, is an older server of ours still alive. */
const net = require('net');
const childProcess = require('child_process');
const fs = require('fs');

/** Is something already listening on this port on this computer? */
const portBusy = (port) => new Promise((resolve) => {
  const s = net.createServer();
  s.once('error', () => resolve(true));
  s.once('listening', () => s.close(() => resolve(false)));
  s.listen(port, '0.0.0.0');
});

/** Does /api/health answer? */
async function healthy(port) {
  try { const r = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(3000) }); return r.ok; } catch { return false; }
}

const ask = (file, args) => new Promise((resolve, reject) => {
  childProcess.execFile(file, args, { windowsHide: true, timeout: 15000 }, (e, out) => (e ? reject(e) : resolve(String(out))));
});

/** Who is listening on a port: { pid, name, command }, or null when that cannot be read. (Process 4 is Windows' own web service: IIS and friends.) */
async function holderOf(port) {
  try {
    const line = (await ask('netstat', ['-ano', '-p', 'TCP'])).split(/\r?\n/).find(l => new RegExp(`^\\s*TCP\\s+\\S+:${Number(port)}\\s+\\S+\\s+LISTENING\\s+\\d+`).test(l));
    const pid = line ? Number(/(\d+)\s*$/.exec(line)[1]) : 0;
    if (!pid) return null;
    if (pid === 4) return { pid, name: 'The Windows web service', command: '' };
    const p = JSON.parse(await ask('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}' | Select-Object Name,CommandLine | ConvertTo-Json -Compress`]));
    return { pid, name: p.Name || '', command: p.CommandLine || '' };
  } catch { return null; }
}

/** An older server of ours (the app was closed or crashed without stopping it) still alive: its process id was written down when it started. */
function staleOwn(pidFile) {
  try {
    const pid = Number(fs.readFileSync(pidFile, 'utf8'));
    if (!pid) return 0;
    process.kill(pid, 0);
    const out = childProcess.execFileSync('tasklist', ['/FI', `PID eq ${pid}`, '/FO', 'CSV', '/NH'], { encoding: 'utf8', windowsHide: true });
    return /node/i.test(out) ? pid : 0;
  } catch { return 0; }
}

module.exports = { portBusy, healthy, staleOwn, holderOf };
