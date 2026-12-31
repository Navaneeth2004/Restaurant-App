'use strict';
/**
 * Runs the real POS Station through first-time set-up, a crash, a backup and restore, a busy port and a mode change, and saves a picture of each screen.
 *   node scripts/smoke-station.js <folder for the pictures> [--exe "path\\to\\POS Station.exe"]
 * Without --exe it runs the app from source. Everything it writes (settings, data, backups) goes to a temporary folder, never the real profile.
 * It drives the window over the Chrome debugging protocol (port 9333), and does not click the Windows "allow" prompt, so the firewall step is skipped.
 */
const { spawn, execSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const HELPER = path.join(__dirname, '..');
const OUT = process.argv[2] || os.tmpdir();
const EXE = process.argv.includes('--exe') ? process.argv[process.argv.indexOf('--exe') + 1] : '';
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'station-e2e-'));
const UPDATES = 9400;   // a stand-in update server on this computer
const PORT = 4177;
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const log = (...a) => console.log(...a);
let fails = 0;
const check = (name, ok, extra) => { if (!ok) fails++; log(ok ? '  ok  ' : '  FAIL', name, ok ? '' : JSON.stringify(extra)); };

const flags = ['--remote-debugging-port=9333', `--user-data-dir=${path.join(T, 'ud')}`];
const app = EXE ? spawn(EXE, flags, { cwd: T, env: { ...process.env, ProgramData: path.join(T, 'pd'), STATION_HIDDEN: '1', STATION_OUT_DIR: path.join(T, 'out'), STATION_UPDATE_URL: `http://127.0.0.1:${UPDATES}` }, stdio: 'ignore' })
  : spawn(require(path.join(HELPER, 'node_modules', 'electron')), ['.', ...flags], { cwd: HELPER, env: { ...process.env, ProgramData: path.join(T, 'pd'), STATION_HIDDEN: '1', STATION_OUT_DIR: path.join(T, 'out'), STATION_UPDATE_URL: `http://127.0.0.1:${UPDATES}` }, stdio: 'ignore' });

async function target() {
  for (let i = 0; i < 60; i++) {
    try { const list = await (await fetch('http://127.0.0.1:9333/json')).json(); const t = list.find(x => x.type === 'page' && x.url.includes('index.html')); if (t) return t; } catch { /* not up yet */ }
    await sleep(500);
  }
  throw new Error('window did not open');
}
let ws; let id = 0; const pending = new Map();
const send = (method, params = {}) => new Promise((resolve, reject) => { const n = ++id; pending.set(n, { resolve, reject }); ws.send(JSON.stringify({ id: n, method, params })); });
const ev = async (expression) => {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception.description || r.exceptionDetails.text);
  return r.result.value;
};
const shot = async (name) => { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(r.data, 'base64')); };
const waitFor = async (expr, ms = 60000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await ev(expr)) return true; } catch { /* page reloading */ } await sleep(400); } return false; };
const fill = (labelStart, value) => ev(`(() => { const l = [...document.querySelectorAll('#wizard label')].find(x => x.textContent.startsWith(${JSON.stringify(labelStart)})); const i = document.getElementById(l.htmlFor); i.value = ${JSON.stringify(value)}; i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
const click = (text) => ev(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === ${JSON.stringify(text)} && !b.hidden).click()`);

(async () => {
  log('starting'); const t = await target(); log('window found');
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id).resolve(d.result || d); pending.delete(d.id); } };
  await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: 780, height: 720, deviceScaleFactor: 1, mobile: false });

  log('first run');
  check('the mode choice is shown', await waitFor("!document.getElementById('choose').hidden"));
  await shot('01-choose');
  await ev("document.querySelector('.choice[data-mode=both]').click()");
  // while the first start reads the data (slow the first time) the window must say so: never the tabs, the QR code or an empty screen
  let sawLoading = false; let sawTabs = false; let sawBlank = false;
  for (let i = 0; i < 400; i++) {
    const v = await ev("({ loading: !document.getElementById('loading').hidden, wizard: !document.getElementById('wizard').hidden, tabs: !document.getElementById('tabs').hidden, choose: !document.getElementById('choose').hidden })");
    if (v.loading) sawLoading = true;
    if (v.tabs) sawTabs = true;
    if (!v.loading && !v.wizard && !v.tabs && !v.choose) sawBlank = true;
    if (v.wizard) break;
    await sleep(50);
  }
  await shot('01b-loading');
  check('the window says "getting ready" meanwhile', sawLoading);
  check('and never shows the tabs before the wizard', !sawTabs);
  check('and is never an empty screen', !sawBlank);
  check('then the wizard (no restaurant yet)', await waitFor("!document.getElementById('wizard').hidden"));
  await click('Next');
  check('an empty step 1 is refused with a message under each field', await ev("document.querySelectorAll('#wizard .field-error:not(:empty)').length >= 5") && await ev("document.querySelector('#wizard h2').textContent === 'Your restaurant'"));
  await fill('Restaurant name', 'E2E Cafe'); await fill('Your name', 'Asha'); await fill('Email', 'e2e@test.example'); await fill('Phone', '9876543210');
  await fill('Password', 'e2epass1234'); await fill('Repeat the password', 'different1234'); await fill('Admin PIN', '1234');
  await click('Next');
  check('a repeated password that differs is refused', await ev("[...document.querySelectorAll('#wizard .field-error')].some(e => e.textContent.includes('not the same'))"));
  check('and so is an easy PIN', await ev("[...document.querySelectorAll('#wizard .field-error')].some(e => e.textContent.includes('predictable'))"));
  await fill('Repeat the password', 'e2epass1234'); await fill('Admin PIN', '2468');
  await shot('02-wizard1'); await click('Next');
  await fill('Port', String(PORT)); await ev("document.querySelector('#wizard .switch').click()");
  check('the tablets switch turned off', await ev("document.querySelector('#wizard .switch').getAttribute('aria-checked') === 'false'"));
  await shot('03-wizard2'); await click('Next'); await shot('04-wizard3');
  await click('Finish');
  check('the loading screen with its steps is shown while the restaurant is made', await waitFor("!document.getElementById('finishing').hidden && document.querySelectorAll('#finishing li').length >= 4", 20000));
  await shot('04b-finishing');
  check('the status tab opens after Finish', await waitFor("!document.getElementById('tab-status').hidden && document.getElementById('wizard').hidden", 90000));
  check('the server runs', await waitFor("window.station.info().then(i => i.snapshot.server.state === 'running')", 60000));
  await sleep(1500);
  let info = await ev('window.station.info()');
  check('mode is both', info.mode === 'both');
  check('health answers on our port', (await (await fetch(`http://127.0.0.1:${PORT}/api/health`)).json()).ok === true);
  const login = await fetch(`http://127.0.0.1:${PORT}/api/auth/owner/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'e2e@test.example', password: 'e2epass1234' }) });
  const lj = await login.json();
  check('the owner made by the wizard can sign in', login.status === 200 && lj.restaurant && lj.restaurant.name === 'E2E Cafe', lj);
  check('the home page is served', (await fetch(`http://127.0.0.1:${PORT}/`)).status === 200);
  check('the restaurant is listed', info.snapshot.restaurants.length === 1 && info.snapshot.restaurants[0].name === 'E2E Cafe');
  await waitFor("window.helper.state().then(s => s.paired)", 30000);
  const printerState = await ev('window.helper.state().then(s => ({ paired: s.paired, url: s.serverUrl, status: s.status.state }))');
  check('the printers joined the local server by themselves', printerState.paired && printerState.url === `http://localhost:${PORT}`, printerState);
  await sleep(1200); await shot('05-status');

  log('lock');
  const locked = await ev("window.station.stop().then(() => 'ran', e => e.message)");
  check('stopping the POS is locked until the admin PIN is given', /LOCKED/.test(locked), locked);
  check('a wrong PIN is refused', /not right/.test(await ev("window.station.unlock('1357').then(() => 'ok', e => e.message)")));
  check('the right PIN opens the lock', (await ev("window.station.unlock('2468').then(() => 'ok', e => e.message)")) === 'ok');
  check('the POS still runs (the locked stop did nothing)', (await ev('window.station.info()')).snapshot.server.state === 'running');
  await ev("document.querySelector('#themeSlot button') && 0");

  log('name lookup');
  const lan = (await ev('window.station.info()')).snapshot.addresses[0];
  const answered = await new Promise((resolve) => {
    const sock = require('dgram').createSocket({ type: 'udp4', reuseAddr: true });
    const want = Buffer.from(lan.address.split('.').map(Number));
    const timer = setTimeout(() => { sock.close(); resolve(false); }, 5000);
    sock.on('message', (m) => { if ((m.readUInt16BE(2) & 0x8000) && m.includes(want) && m.includes(Buffer.from('restaurant'))) { clearTimeout(timer); sock.close(); resolve(true); } });
    sock.bind(5353, () => {
      try { sock.addMembership('224.0.0.251', lan.address); sock.setMulticastInterface(lan.address); sock.setMulticastLoopback(true); } catch { /* checked below */ }
      const q = Buffer.concat([Buffer.alloc(12), Buffer.from([10]), Buffer.from('restaurant'), Buffer.from([5]), Buffer.from('local'), Buffer.from([0, 0, 1, 0, 1])]);
      q.writeUInt16BE(1, 4);
      sock.send(q, 5353, '224.0.0.251');
    });
  });
  check('asking for restaurant.local on the network gets this PC\'s address', answered, lan);
  check('and the app shows the short address', (await ev('window.station.info()')).snapshot.nameUrl === `http://restaurant.local:${PORT}`);

  const alignment = () => ev(`(() => { const bad = []; for (const c of document.querySelectorAll('main .row, main .actions, .modal-actions')) { if (c.offsetParent === null) continue; const b = [...c.children].filter(x => x.classList.contains('btn') && x.offsetParent); if (b.length < 2) continue; const r = b.map(x => x.getBoundingClientRect()); if (r.some(x => Math.abs(x.top - r[0].top) > 1 || Math.abs(x.height - r[0].height) > 1)) bad.push(c.className + ': ' + b.map(x => x.textContent).join('|')); } return bad; })()`);
  const sweep = async (theme) => {
    for (const name of ['Status', 'Printers', 'Network', 'Backups', 'Tools']) {
      await click(name); await sleep(450); await shot(`06-${theme}-${name.toLowerCase()}`);
      const bad = await alignment();
      check(`${theme} / ${name}: the buttons in each row line up`, bad.length === 0, bad);
      const cut = await ev("[...document.querySelectorAll('main p, main .btn')].filter(e => e.offsetParent && e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflow !== 'visible').map(e => e.textContent.slice(0, 30))");
      check(`${theme} / ${name}: nothing is cut off`, cut.length === 0, cut);
    }
  };
  log('tabs, dark');
  await sweep('dark');
  log('typing is not interrupted');
  await click('Tools');
  await ev("(() => { const i = document.querySelector('#tab-tools input[type=number]'); i.focus(); i.value = '4555'; })()");
  await ev('(() => { for (let n = 0; n < 5; n++) { snap = { ...snap, lastOrder: String(n) }; layout(); } })()');
  check('a status update does not take the cursor out of a box or erase what was typed', await ev("document.activeElement.type === 'number' && document.activeElement.value === '4555'"));
  await ev("document.activeElement.blur(); document.querySelector('#tab-tools input[type=number]').value = ''");
  log('light mode');
  await ev("document.querySelector('#themeSlot button').click()");
  check('the theme switch changes the page to light and remembers it', await ev("document.documentElement.dataset.theme === 'light' && localStorage.getItem('pos-station-theme') === 'light'"));
  await sweep('light');
  await ev("document.querySelector('#themeSlot button').click()");
  check('and back to dark', await ev("document.documentElement.dataset.theme === 'dark'"));
  await click('Tools'); await click('Check my setup'); await sleep(2500); await shot('07-checks');
  const checks = await ev('window.station.checks()');
  check('setup check returns items', checks.length >= 8, checks);

  log('backups');
  await click('Backups'); await click('Back up now');
  check('a backup appears', await waitFor("window.station.info().then(i => i.snapshot.backup.count >= 1)", 60000));
  await sleep(500); await shot('08-backups');
  const copy = (await ev('window.station.info()')).snapshot.backup.list[0].name;

  log('crash recovery');
  const pid = (await ev('window.station.info()')).snapshot.server.pid;
  execSync(`taskkill /PID ${pid} /F`);
  check('it notices the crash', await waitFor("window.station.info().then(i => i.snapshot.server.restarts >= 1)", 20000));
  check('and the server comes back', await waitFor("window.station.info().then(i => i.snapshot.server.state === 'running')", 40000));
  check('on the same port', (await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok);

  log('restore');
  await ev(`window.station.restore(${JSON.stringify(copy)})`);
  check('the server is back after a restore', await waitFor("window.station.info().then(i => i.snapshot.server.state === 'running')", 60000));
  check('the owner still signs in', (await fetch(`http://127.0.0.1:${PORT}/api/auth/owner/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'e2e@test.example', password: 'e2epass1234' }) })).status === 200);

  log('reset password');
  await ev("window.station.resetPassword('e2e@test.example', 'brandnew1234')");
  check('the new password works', (await fetch(`http://127.0.0.1:${PORT}/api/auth/owner/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'e2e@test.example', password: 'brandnew1234' }) })).status === 200);

  log('moving to another computer');
  await ev("window.station.unlock('2468')");
  const moved = await ev("window.station.exportMove()");
  check('the file to move is made', fs.existsSync(moved) && moved.startsWith(path.join(T, 'out')), moved);
  check('the POS is running again after making it', await waitFor("window.station.info().then(i => i.snapshot.server.state === 'running')", 60000));
  await ev("window.station.stop()");
  const dataDir = path.join(T, 'pd', 'POS Station', 'data');
  fs.writeFileSync(path.join(dataDir, 'marker.txt'), 'before the move');
  const loaded = await ev(`window.station.importMove(${JSON.stringify(moved)})`);
  check('loading the file brings the restaurant back and starts the POS', loaded.restaurants === 1 && await waitFor("window.station.info().then(i => i.snapshot.server.state === 'running')", 90000), loaded);
  check('what was there before is kept, not deleted', fs.existsSync(path.join(loaded.keptAt, 'marker.txt')) && !fs.existsSync(path.join(dataDir, 'marker.txt')), loaded);
  check('the owner still signs in after the move', (await fetch(`http://127.0.0.1:${PORT}/api/auth/owner/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'e2e@test.example', password: 'brandnew1234' }) })).status === 200);
  check('a file that is not ours is refused and the POS keeps running', /not a file made by/.test(await ev(`window.station.importMove(${JSON.stringify(path.join(T, 'ud', 'config.json'))}).then(() => 'ok', e => e.message)`)) && (await fetch(`http://127.0.0.1:${PORT}/api/health`)).ok);
  await click('Tools'); await sleep(600); await shot('10-tools-move');

  log('updating');
  const installer = Buffer.from('this is not a real installer');
  const sha = require('crypto').createHash('sha256').update(installer).digest('hex');
  const serve = (port, extra) => {
    const server = require('http').createServer((req, res) => {
      if (req.url === '/latest.json') { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ version: '9.9.9', file: 'POS-Station-Setup-9.9.9.exe', sha256: sha, bytes: installer.length, notes: 'A test update', ...extra })); } else if (/9\.9\.9/.test(req.url)) res.end(installer); else { res.statusCode = 404; res.end(); }
    });
    return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
  };
  const feeds = [await serve(UPDATES, { moved: `http://127.0.0.1:${UPDATES + 1}` }), await serve(UPDATES + 1, {})];   // the first says "we have moved" to the second
  const found = await ev('window.station.checkUpdate()');
  check('a newer version is found at the update address', found.available && found.version === '9.9.9', found);
  check('a "moved" address is followed and remembered', JSON.parse(fs.readFileSync(path.join(T, 'ud', 'config.json'), 'utf8')).updateUrl === `http://127.0.0.1:${UPDATES + 1}`);
  check('the banner offers it', await waitFor("!document.getElementById('update').hidden && document.getElementById('updateText').textContent.includes('9.9.9')", 8000));
  await shot('11-update-banner');
  const overflow = await ev("(() => { const b = document.getElementById('update'); return b.scrollWidth > b.clientWidth + 1; })()");
  check('the banner text fits', overflow === false);
  const refused = await ev("window.helper.installUpdate().then(() => 'ok', e => e.message)");
  check('the installer that cannot start is reported, and the old version carries on', refused !== 'ok', refused);
  check('the POS is running again after a failed update', await waitFor("window.station.info().then(i => i.snapshot.server.state === 'running')", 90000));
  check('a safety copy was made before the update', (await ev('window.station.info()')).snapshot.backup.count >= 2);
  feeds.forEach(f => f.close());
  try { fs.rmSync(path.join(os.tmpdir(), 'POS-Station-Update-9.9.9.exe'), { force: true }); } catch { /* gone */ }

  log('port in use');
  await ev('window.station.stop()');
  const blocker = require('net').createServer().listen(PORT, '0.0.0.0'); await sleep(300);
  await ev('window.station.start()').catch(() => {});
  check('a busy port is worked around by itself: the POS runs on another port', await waitFor(`window.station.info().then(i => i.snapshot.server.state === 'running' && i.snapshot.port !== ${PORT})`, 90000));
  info = await ev('window.station.info()');
  check('and the owner is told in plain words, with the new address', /is using port/.test(info.snapshot.notice) && info.snapshot.notice.includes(`:${info.snapshot.port}`), info.snapshot.notice);
  check('the new port answers', (await fetch(`http://127.0.0.1:${info.snapshot.port}/api/health`)).ok);
  await shot('08b-notice');
  await ev('window.station.clearNotice()');
  check('the notice can be dismissed', (await ev('window.station.info()')).snapshot.notice === '');
  blocker.close();

  log('mode change to printers only');
  await ev("window.station.setMode('helper')");
  await sleep(2500);
  check('the server stopped', await new Promise(r => fetch(`http://127.0.0.1:${PORT}/api/health`).then(() => r(false), () => r(true))));
  info = await ev('window.station.info()');
  check('mode is helper and no station', info.mode === 'helper' && info.snapshot === null, info);
  await shot('09-helper-mode');
})().catch((e) => { console.error('E2E ERROR', e); fails++; }).finally(() => {
  try { execSync(`taskkill /PID ${app.pid} /T /F`, { stdio: 'ignore' }); } catch { /* gone */ }
  log(fails ? `\n${fails} FAILED` : '\nall passed'); log('temp:', T);
  process.exit(fails ? 1 : 0);
});
