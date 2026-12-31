'use strict';
/* Small helpers every screen uses. Text from the server (kitchen names, errors) is only ever put in with textContent. */
const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...kids) => {
  const node = Object.assign(document.createElement(tag), props);
  kids.forEach(k => node.append(k));
  return node;
};
const plain = (e) => String((e && e.message) || e).replace(/^Error invoking remote method '[^']*': (Error: )?/, '');

let toastTimer = null;
/** A short message at the bottom, like the toasts in the POS. */
function toast(text, kind = 'success') {
  const t = $('toast');
  clearTimeout(toastTimer);
  t.textContent = text; t.className = kind === 'error' ? 'toast error' : 'toast'; t.hidden = false;
  toastTimer = setTimeout(() => { t.hidden = true; }, kind === 'error' ? 6000 : 2500);
}

/** "31 Dec 2026, 5:49 pm" (never 12/31/2026, which reads differently in different countries). */
const when = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function ago(iso) {
  if (!iso) return 'never';
  const mins = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  return mins < 1440 ? `${count(Math.round(mins / 60), 'hour', 'hours')} ago` : `${count(Math.round(mins / 1440), 'day', 'days')} ago`;
}
/** Text that keeps itself up to date ("4 min ago" becomes "5 min ago") without the screen being redrawn. */
const agoEl = (iso) => el('time', { textContent: ago(iso), dateTime: iso || '' }, ...[]);
const dot = (level) => el('span', { className: `dot ${level}`, title: { ok: 'Good', warn: 'Needs a look', bad: 'Problem' }[level] || '' });
const row = (label, ...value) => el('div', { className: 'kv' }, el('span', { className: 'k', textContent: label }), el('span', { className: 'v' }, ...value));

let appMode = '';   // '' | 'helper' | 'server' | 'both'
let snap = null;    // the newest picture of the server side (station.snapshot)
const RUN = { running: ['ok', 'The POS is running'], starting: ['warn', 'Starting…'], stopped: ['bad', 'The POS is stopped'], crashed: ['bad', 'The POS stopped and is starting again'], blocked: ['bad', 'The POS cannot start'] };
