'use strict';
/* The set-up window. Text from the server (kitchen names, errors) is only ever put in with textContent. */
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  kids.forEach(k => node.append(k));
  return node;
};
let state = null;
let draft = {};
let toastTimer = null;
let testPaper = '80mm'; // the roll of the bill printer, only used for the sample bill

/** A short message at the bottom, like the toasts in the POS. */
function toast(text, kind = 'success') {
  const t = $('toast');
  t.textContent = text; t.className = `toast ${kind === 'error' ? 'error' : ''}`; t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, kind === 'error' ? 6000 : 2500);
}
const plain = (e) => String((e && e.message) || e).replace(/^Error invoking remote method '[^']*': (Error: )?/, '');

const DEFAULT = { mode: 'windows', name: '', host: '', port: 9100, copies: 1, cut: true, drawer: false };

function showStatus(s) {
  const pill = $('pill');
  pill.className = `pill ${s.state}`;
  pill.textContent = s.label || '';
  if (s.state === 'offline' && s.error) pill.title = s.error;
  const list = $('recent');
  list.replaceChildren(...(s.recent.length === 0 ? [el('li', { className: 'muted', textContent: 'Nothing printed yet.' })]
    : s.recent.map(r => el('li', { className: r.ok ? '' : 'bad', textContent: `${new Date(r.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}  ${r.text}` }))));
}

/** The kitchens this computer can print for: one row when the restaurant has one kitchen, else one per kitchen that prints tickets. */
function rows() {
  const k = state.kitchens;
  const bill = { key: 'bill', name: 'Customer bills', hint: 'Waiters press Print Bill and are asked first. The paper width of a real bill comes from its bill style. Test print draws a sample bill.' };
  if (!k) return [bill];
  if (k.kitchens.length <= 1) return [{ key: 'none', name: 'Kitchen tickets' }, bill];
  return [...k.kitchens.filter(x => x.prints).map(x => ({ key: String(x.id), name: x.name })), bill];
}

function card(row) {
  const p = { ...DEFAULT, ...draft[row.key] };
  const set = (patch) => { draft[row.key] = { ...p, ...patch }; };
  const system = el('select', { onchange: e => set({ name: e.target.value }) },
    el('option', { value: '', textContent: 'Choose a printer…' }),
    ...state.system.map(s => el('option', { value: s.name, textContent: s.label + (s.isDefault ? ' (default)' : ''), selected: s.name === p.name })));
  const mode = el('select', { onchange: e => { set({ mode: e.target.value }); render(); } },
    el('option', { value: 'windows', textContent: 'A printer installed on this computer', selected: p.mode === 'windows' }),
    el('option', { value: 'network', textContent: 'A network printer (by address)', selected: p.mode === 'network' }));
  const copies = el('input', { type: 'number', min: 1, max: 5, value: p.copies, onchange: e => set({ copies: e.target.value }) });
  const body = p.mode === 'windows'
    ? [el('label', { className: 'wide' }, 'Printer', system)]
    : [el('label', {}, 'Printer address', el('input', { value: p.host, placeholder: '192.168.1.50', onchange: e => set({ host: e.target.value }) })),
       el('label', {}, 'Port', el('input', { type: 'number', value: p.port, onchange: e => set({ port: e.target.value }) })),
       el('label', { className: 'wide' }, el('input', { type: 'checkbox', checked: p.cut, onchange: e => set({ cut: e.target.checked }) }), 'Cut the paper after each ticket'),
       el('label', { className: 'wide' }, el('input', { type: 'checkbox', checked: p.drawer, onchange: e => set({ drawer: e.target.checked }) }), 'Open the cash drawer with each ticket')];
  const result = el('span', { className: 'muted' });
  const test = el('button', { textContent: 'Test print', onclick: async () => {
    test.disabled = true; result.className = 'muted'; result.textContent = 'Saving and printing…';
    try { state = await window.helper.savePrinters(draft); await window.helper.test(row.key, testPaper); result.textContent = ''; toast(`${row.name}: test sent to the printer`); }
    catch (e) { result.className = 'error'; result.textContent = plain(e); toast(`${row.name}: ${plain(e)}`, 'error'); }
    test.disabled = false;
  } });
  return el('div', { className: 'card' }, el('h3', { textContent: row.name }), ...(row.hint ? [el('p', { className: 'muted small', textContent: row.hint })] : []),
    el('div', { className: 'grid' }, el('label', { className: 'wide' }, 'Connection', mode), ...body, el('label', {}, 'Copies', copies)),
    el('div', { className: 'row tight' }, test, ...(row.key === 'bill' ? [el('label', { className: 'inline' }, 'Sample on ', el('select', { onchange: e => { testPaper = e.target.value; } },
      el('option', { value: '80mm', textContent: '80 mm paper', selected: testPaper === '80mm' }), el('option', { value: '58mm', textContent: '58 mm paper', selected: testPaper === '58mm' })))] : []), result));
}

/** A newer helper is on the server: say so, and let the person install it when it suits them. */
function showUpdate(info) {
  $('update').hidden = !info;
  if (info) $('updateText').textContent = `A new version (${info.version}) of the Print Helper is ready.`;
}

function render() {
  const s = state;
  showUpdate(s.update);
  $('join').hidden = s.paired; $('setup').hidden = !s.paired;
  $('restaurant').textContent = s.paired && s.restaurant ? s.restaurant.name : '';
  showStatus(s.status);
  if (!s.paired) return;
  const list = rows();
  const note = $('kitchenNote');
  if (!s.kitchens) note.textContent = s.kitchensError || 'Loading the kitchens…';
  else if (s.kitchens.output === 'screen') note.textContent = 'Printed tickets are off. In the POS, open Admin, Restaurant, Kitchen Output and choose Printed tickets or Both.';
  else note.textContent = 'Choose where each kitchen and the customer bills print. This computer prints only what has a printer chosen here.';
  // the restaurant had one kitchen and now has several: the old single printer no longer receives tickets
  const several = s.kitchens && s.kitchens.kitchens.filter(x => x.prints).length > 1;
  if (several && s.printers.none && !s.kitchens.kitchens.some(x => s.printers[String(x.id)])) note.textContent += ' You now have several kitchens: choose a printer for each of them.';
  $('kitchens').replaceChildren(...list.map(card));
  $('foot').textContent = `${s.serverUrl} · version ${s.version} · starts with Windows`;
}

async function load() {
  state = await window.helper.state();
  draft = JSON.parse(JSON.stringify(state.printers || {}));
  render();
}

$('pair').onclick = async () => {
  $('joinError').textContent = ''; $('pair').disabled = true;
  try {
    state = await window.helper.pair({ serverUrl: $('server').value, code: $('code').value, deviceName: $('name').value });
    draft = {}; render();
    toast('Connected to the restaurant');
  } catch (e) { $('joinError').textContent = plain(e); }
  $('pair').disabled = false;
};
$('save').onclick = async () => {
  try { state = await window.helper.savePrinters(draft); render(); toast('Printer settings saved'); }
  catch (e) { toast(plain(e), 'error'); }
};
$('updateGo').onclick = async () => {
  $('updateGo').disabled = true; $('updateText').textContent = 'Downloading the update. The helper will close and the installer will open.';
  try { await window.helper.installUpdate(); }
  catch (e) { toast(plain(e), 'error'); $('updateGo').disabled = false; if (state) showUpdate(state.update); }
};
window.helper.onUpdate(showUpdate);
$('unpair').onclick = () => { $('confirm').hidden = false; };
$('unpairNo').onclick = () => { $('confirm').hidden = true; };
$('unpairYes').onclick = async () => { $('confirm').hidden = true; state = await window.helper.unpair(); draft = {}; render(); toast('This computer was removed from the restaurant'); };
/** Asks the server for the kitchens again (a kitchen may now use tickets). Redraws only when the list changed, so typing is not disturbed. */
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
  if (back) void refreshKitchens(); // the connection came back
});
setInterval(() => { if (!document.hidden) void refreshKitchens(); }, 15000);
window.addEventListener('focus', () => { void refreshKitchens(); });
void load();
