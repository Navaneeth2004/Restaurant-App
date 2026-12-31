'use strict';
/* The Printers tab: one card per kitchen and one for customer bills. */
let state = null;
let draft = {};
let testPaper = '80mm';   // the roll of the bill printer, only used for the sample bill

const DEFAULT = { mode: 'windows', name: '', host: '', port: 9100, copies: 1, cut: true, drawer: false };

/** The kitchens this computer can print for: one row when the restaurant has one kitchen, else one per kitchen that prints tickets. */
function rows() {
  const k = state.kitchens;
  const bill = { key: 'bill', name: 'Customer bills', hint: 'Waiters press Print Bill and are asked first. The paper width of a real bill comes from its bill style. Test print draws a sample bill.' };
  if (!k) return [bill];
  if (k.kitchens.length <= 1) return [{ key: 'none', name: 'Kitchen tickets' }, bill];
  return [...k.kitchens.filter(x => x.prints).map(x => ({ key: String(x.id), name: x.name })), bill];
}

const option = (value, text, selected) => el('option', { value, textContent: text, selected });
const choice = (items, current, onchange) => el('select', { onchange: (e) => onchange(e.target.value) }, ...items.map(([v, t]) => option(v, t, v === current)));

function switchLine(title, on, change) {
  return switchRow(title, '', switchControl({ on, label: title, change: async (next) => { change(next); } }));
}

function printerCard(row) {
  const p = { ...DEFAULT, ...draft[row.key] };
  const set = (patch) => { draft[row.key] = { ...p, ...patch }; };
  const connection = field('Connection', choice([['windows', 'A printer installed on this computer'], ['network', 'A network printer (by address)']], p.mode, (v) => { set({ mode: v }); renderPrinters(true); }));
  const copies = field('Copies', input({ type: 'number', min: 1, max: 5, value: p.copies, onchange: (e) => set({ copies: e.target.value }) }));
  const printer = p.mode === 'windows'
    ? [field('Printer', el('select', { onchange: (e) => set({ name: e.target.value }) }, option('', 'Choose a printer…', false),
      ...state.system.map(s => option(s.name, s.label + (s.isDefault ? ' (default)' : ''), s.name === p.name))))]
    : [field('Printer address', input({ value: p.host, placeholder: '192.168.1.50', onchange: (e) => set({ host: e.target.value }) })),
       field('Port', input({ type: 'number', value: p.port, onchange: (e) => set({ port: e.target.value }) }))];
  const extras = p.mode === 'network' ? [switchLine('Cut the paper after each ticket', p.cut, (v) => set({ cut: v })), switchLine('Open the cash drawer with each ticket', p.drawer, (v) => set({ drawer: v }))] : [];
  const test = btn('Test print', { run: async () => { state = await window.helper.savePrinters(draft); await window.helper.test(row.key, testPaper); }, done: `${row.name}: test sent to the printer` });
  const paper = row.key === 'bill' ? [field('Sample paper size', choice([['80mm', '80 mm paper'], ['58mm', '58 mm paper']], testPaper, (v) => { testPaper = v; }))] : [];
  return card(row.name, ...(row.hint ? [el('p', { className: 'muted small', textContent: row.hint })] : []),
    el('div', { className: 'grid2' }, el('div', { className: 'wide' }, connection), ...printer.map(f => (p.mode === 'windows' ? el('div', { className: 'wide' }, f) : f)), copies),
    ...extras, el('div', { className: 'test-row' }, ...paper, test));
}

/** @param force draw even if a field has focus (a choice was just made in it) */
function renderPrinters(force = false) {
  if (!state || !state.paired) return;
  const list = rows();
  draw($('kitchens'), { list, system: state.system, saved: state.printers }, () => list.map(printerCard), force);
}
