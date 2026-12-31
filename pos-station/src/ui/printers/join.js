'use strict';
/* The Printers tab, around the cards: joining the restaurant, the status of the connection, the latest tickets, updates. */
const PILL = { online: 'ok', offline: 'warn', blocked: 'bad', unlinked: 'bad', idle: '' };

function showStatus(s) {
  if (appMode === 'helper') {   // when the POS runs here, the header shows the whole station instead (tabs.js)
    const pill = $('pill');
    pill.hidden = false; pill.className = `pill ${PILL[s.state] || ''}`;
    pill.textContent = { online: 'Connected', offline: 'No connection', blocked: 'Not in your plan', unlinked: 'Removed', idle: 'Not set up' }[s.state] || '';
    pill.title = s.error && s.state === 'offline' ? s.error : (s.label || '');
  }
  const mark = (r) => `${new Date(r.at).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true })}   ${r.text}`;
  $('recent').replaceChildren(...(s.recent.length === 0 ? [el('li', { className: 'muted', textContent: 'Nothing printed yet.' })]
    : s.recent.map(r => el('li', { className: r.ok ? '' : 'bad', textContent: mark(r) }))));
}

function renderJoin() {
  const s = state;
  showUpdate(s.update);
  $('join').hidden = s.paired; $('setup').hidden = !s.paired;
  $('localJoin').hidden = appMode !== 'both'; $('remoteJoin').hidden = appMode === 'both';
  if (appMode === 'helper') $('restaurant').textContent = s.paired && s.restaurant ? s.restaurant.name : '';
  showStatus(s.status);
  if (!s.paired) return;
  const note = $('kitchenNote');
  if (!s.kitchens) note.textContent = s.kitchensError || 'Loading the kitchens…';
  else if (s.kitchens.output === 'screen') note.textContent = 'Printed tickets are off. In the POS, open Admin, Restaurant, Kitchen Output and choose Printed tickets or Both.';
  else note.textContent = 'Choose where each kitchen and the customer bills print. This computer prints only what has a printer chosen here.';
  // the restaurant had one kitchen and now has several: the old single printer no longer receives tickets
  const several = s.kitchens && s.kitchens.kitchens.filter(x => x.prints).length > 1;
  if (several && s.printers.none && !s.kitchens.kitchens.some(x => s.printers[String(x.id)])) note.textContent += ' You now have several kitchens: choose a printer for each of them.';
  renderPrinters();
  $('foot').textContent = `${s.serverUrl} · version ${s.version} · starts with Windows`;
}
const render = (force) => { renderJoin(); if (force) renderPrinters(true); };

async function loadPrinters() {
  state = await window.helper.state();
  draft = JSON.parse(JSON.stringify(state.printers || {}));
  render();
}

const afterJoin = () => { draft = {}; render(true); };
$('pair').onclick = (e) => busy(e.currentTarget, async () => { state = await window.helper.pair({ serverUrl: $('server').value, code: $('code').value, deviceName: $('name').value }); afterJoin(); }, 'Connected to the restaurant');
$('save').onclick = (e) => busy(e.currentTarget, async () => { state = await window.helper.savePrinters(draft); render(); }, 'Printer settings saved');
$('joinLocal').onclick = (e) => busy(e.currentTarget, async () => { state = await window.station.connectPrinters(); afterJoin(); }, 'The printers are connected');
$('unpair').onclick = async () => {
  if (!(await confirmBox({ title: 'Remove this computer?', text: 'This stops printing here until you join again with a new code.', yes: 'Remove', danger: true }))) return;
  state = await window.helper.unpair(); afterJoin(); toast('This computer was removed from the restaurant');
};

/** Asks the server for the kitchens again (a kitchen may now use tickets). Redraws only when the list changed. */
async function refreshKitchens() {
  if (!state || !state.paired) return;
  try {
    const k = await window.helper.kitchens();
    if (k && JSON.stringify(k) !== JSON.stringify(state.kitchens)) { state.kitchens = k; state.kitchensError = ''; render(); }
  } catch { /* offline: the next try will do */ }
}
window.helper.onStatus(s => {
  const back = state && state.status.state !== 'online' && s.state === 'online';
  if (state) { state.status = s; showStatus(s); }
  if (back) void refreshKitchens();   // the connection came back
});
setInterval(() => { if (!document.hidden) void refreshKitchens(); }, 15000);
window.addEventListener('focus', () => { void refreshKitchens(); });
