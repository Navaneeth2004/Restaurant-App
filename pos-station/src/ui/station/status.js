'use strict';
/* The Status tab: is the POS running, the address for tablets and phones, and the health of each part. */

/** The printer part's state, from the Printers tab's own status. */
function printerState() {
  const st = state && state.status ? state.status.state : 'idle';
  return st === 'online' ? ['ok', 'connected'] : st === 'idle' ? ['warn', 'not set up'] : st === 'blocked' ? ['warn', 'not in your plan'] : ['bad', 'not connected'];
}

function healthRows(s) {
  const run = RUN[s.server.state] || RUN.stopped;
  const rows = [row('POS server', dot(run[0]), run[1]), row('Last order received', s.lastOrder ? agoEl(s.lastOrder) : 'none yet')];
  if (appMode === 'both') { const p = printerState(); rows.push(row('Printers', dot(p[0]), p[1])); }
  rows.push(row('Last backup', dot(s.backup.stale ? 'warn' : 'ok'), s.backup.at ? agoEl(s.backup.at) : 'none yet'));
  rows.push(row('Tablets and phones', dot(s.firewall.open ? 'ok' : 'warn'), s.firewall.open ? 'allowed' : 'blocked by Windows'));
  return rows;
}

function serverCard(s) {
  const run = RUN[s.server.state] || RUN.stopped;
  const on = s.server.state === 'running';
  const busyNow = s.server.state === 'starting';
  return card('', el('div', { className: 'big' }, dot(run[0]), run[1]),
    ...(s.server.message ? [el('p', { className: 'muted', textContent: s.server.message })] : []),
    ...(s.server.restarts ? [el('p', { className: 'muted small', textContent: `Restarted by itself ${s.server.restarts === 1 ? 'once' : `${s.server.restarts} times`} since the app opened.` })] : []),
    el('div', { className: 'row' },
      btn('Open the POS', { kind: 'brand', disabled: !on, onclick: () => window.station.openPos() }),
      btn(on || busyNow ? 'Restart' : 'Start', { run: () => (on ? window.station.restart() : window.station.start()) }),
      btn('Stop', { disabled: s.server.state === 'stopped', run: () => window.station.stop() })));
}

function addressCard(s) {
  if (!s.url) return card('Open the POS on tablets and phones', alertBox('bad', 'This computer has no network address. Check the Wi-Fi or cable.'));
  return card('Open the POS on tablets and phones',
    el('div', { className: 'qr-row' }, el('div', { className: 'stack' }, el('div', { className: 'big', textContent: s.nameUrl || s.url }),
      ...(s.nameUrl ? [el('p', { className: 'muted small', textContent: `If the name does not open on a device (some Android phones and older tablets cannot find .local names), type the address with numbers instead: ${s.url}` })] : []),
      el('p', { className: 'muted small', textContent: 'To test: join the same Wi-Fi as this computer (not mobile data or a guest network), then scan the code with the phone\'s camera.' })),
      ...(s.qr ? [el('img', { className: 'qr', src: s.qr, alt: 'QR code of the address' })] : [])),
    ...(s.firewall.open ? [] : [alertBox('warn', 'If the page does not open, Windows is blocking it. Turn on "Allow tablets and phones" in the Network tab.')]));
}

function renderStatus() {
  const box = $('tab-status');
  if (!snap) { draw(box, 'loading', () => [card('', el('div', { className: 'spinner' }))]); return; }
  const printers = appMode === 'both' ? printerState() : null;
  draw(box, { snap, printers }, () => [serverCard(snap), addressCard(snap), card('Health', ...healthRows(snap))]);
}
