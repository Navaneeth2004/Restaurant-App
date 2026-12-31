'use strict';
/* The shared building blocks, in the same shapes as the POS website: buttons, fields, switches, notices. */
const ICONS = {
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.6A17 17 0 0 0 2 12s3.6 7 10 7a10 10 0 0 0 4.4-1M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
};
function icon(name) {
  const s = el('span', { className: 'icon' });
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[name]}</svg>`;   // fixed pictures written above, never text from outside
  return s;
}

/** A button. `run` is what it does: the button shows a spinner meanwhile and a failure is shown as a message. `done` is the message on success. */
function btn(text, { kind = '', small = false, run, done, onclick, ...rest } = {}) {
  const b = el('button', { type: 'button', textContent: text, className: ['btn', kind && `btn-${kind}`, small && 'btn-sm'].filter(Boolean).join(' '), ...rest });
  if (onclick) b.onclick = onclick; else if (run) b.onclick = () => busy(b, run, done);
  return b;
}

/** Runs an action behind a button. Asks for the admin PIN if the action is locked. Errors are shown as a message. */
async function busy(button, work, done) {
  if (button.classList.contains('loading')) return undefined;
  button.classList.add('loading'); button.setAttribute('aria-busy', 'true');
  try {
    const result = await guarded(work);
    if (result === CANCELLED) return undefined;
    if (done) toast(done);
    return result;
  } catch (e) { toast(plain(e), 'error'); return undefined; } finally { button.classList.remove('loading'); button.removeAttribute('aria-busy'); }
}

let fieldCount = 0;
/** A label above an input, with room for a hint and an error. */
function field(label, input, { hint = '' } = {}) {
  input.id = input.id || `field${++fieldCount}`; input.classList.add('input');
  return el('div', { className: 'field' }, el('label', { htmlFor: input.id, textContent: label }), input,
    ...(hint ? [el('p', { className: 'hint', textContent: hint })] : []), el('p', { className: 'field-error', role: 'alert' }));
}
const input = (props = {}) => el('input', { autocomplete: 'off', spellcheck: false, ...props });
function showError(box, message) {
  const i = box.querySelector('.input'); i.classList.toggle('invalid', !!message);
  box.querySelector('.field-error').textContent = message || '';
}

/** The on/off switch, the same as the website's. It flips at once, shows a spinner while the change is made, and flips back if it fails. */
function switchControl({ on, label, change }) {
  const s = el('button', { type: 'button', className: 'switch', role: 'switch' }, el('span', { className: 'knob' }));
  s.setAttribute('aria-label', label); s.setAttribute('aria-checked', String(on));
  s.onclick = async () => {
    if (s.classList.contains('loading')) return;
    const before = s.getAttribute('aria-checked') === 'true';
    s.setAttribute('aria-checked', String(!before)); s.classList.add('loading');
    try { if ((await guarded(() => change(!before))) === CANCELLED) s.setAttribute('aria-checked', String(before)); }
    catch (e) { s.setAttribute('aria-checked', String(before)); toast(plain(e), 'error'); }
    s.classList.remove('loading');
  };
  return s;
}
const switchRow = (title, text, sw) => el('div', { className: 'switch-row' }, el('div', {}, el('b', { textContent: title }), el('p', { className: 'muted small', textContent: text })), sw);
const alertBox = (kind, text) => el('div', { className: `alert ${kind}`, role: kind === 'info' ? 'status' : 'alert' }, el('span', { textContent: text }));
const card = (title, ...kids) => el('div', { className: 'card' }, ...(title ? [el('h3', { textContent: title })] : []), ...kids);

/** A password box with an eye to show what was typed. @returns { box, input } */
function passwordField(label, hint = '') {
  const i = input({ type: 'password', autocomplete: 'new-password' });
  const eye = el('button', { type: 'button', className: 'btn btn-sm btn-ghost', title: 'Show or hide the password' }, icon('eye'));
  eye.onclick = () => { const show = i.type === 'password'; i.type = show ? 'text' : 'password'; eye.replaceChildren(icon(show ? 'eyeOff' : 'eye')); };
  const box = field(label, i, { hint });
  const wrap = el('div', { className: 'pw' });
  i.replaceWith(wrap); wrap.append(i, eye);
  return { box, input: i };
}
