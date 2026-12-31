'use strict';
/* One dialog for everything that needs a yes or a PIN. Escape or a click outside means no. */
const CANCELLED = Symbol('cancelled');

function dialog(title, body, actions) {
  return new Promise((resolve) => {
    const root = $('modalRoot'); const before = document.activeElement;
    const finish = (value) => { document.removeEventListener('keydown', onKey); root.hidden = true; root.replaceChildren(); if (before && before.focus) before.focus(); resolve(value); };
    const onKey = (e) => { if (e.key === 'Escape') finish(false); };
    const box = el('div', { className: 'modal', role: 'dialog' }, el('h3', { textContent: title }), ...body, el('div', { className: 'modal-actions' }, ...actions(finish)));
    box.setAttribute('aria-modal', 'true'); box.tabIndex = -1;
    root.replaceChildren(box); root.hidden = false;
    root.onmousedown = (e) => { if (e.target === root) finish(false); };
    document.addEventListener('keydown', onKey);
    (box.querySelector('input') || box.querySelector('.btn-brand, .btn-danger') || box).focus();
  });
}

/** @returns true when the person pressed the main button. */
const confirmBox = ({ title, text, yes, danger = false }) => dialog(title, [el('p', { className: 'muted', textContent: text })],
  (finish) => [el('span', { className: 'gap' }), btn('Cancel', { onclick: () => finish(false) }), btn(yes, { kind: danger ? 'danger' : 'brand', onclick: () => finish(true) })]);

/** Asks for an admin PIN of the restaurant. @returns true once the lock is open. */
function askPin() {
  const pin = input({ type: 'password', inputMode: 'numeric', maxLength: 6, placeholder: 'Admin PIN' });
  const entry = field('Admin PIN', pin);
  return dialog('This needs the admin PIN', [el('p', { className: 'muted', textContent: 'Enter the PIN of an admin of this restaurant. It then stays open for 5 minutes.' }), entry], (finish) => {
    const go = btn('Unlock', { kind: 'brand' });
    const submit = async () => {
      if (go.classList.contains('loading')) return;
      showError(entry, ''); go.classList.add('loading');
      try { await window.station.unlock(pin.value); finish(true); } catch (e) { showError(entry, plain(e)); pin.select(); }
      go.classList.remove('loading');
    };
    go.onclick = submit; pin.onkeydown = (e) => { if (e.key === 'Enter') submit(); };
    const forgot = btn('Forgot the PIN?', { kind: 'ghost', small: true, title: 'A Windows administrator can approve instead', onclick: async () => {
      showError(entry, ''); forgot.classList.add('loading');
      try { await window.station.unlockAdmin(); finish(true); } catch (e) { showError(entry, plain(e)); }
      forgot.classList.remove('loading');
    } });
    return [forgot, el('span', { className: 'gap' }), btn('Cancel', { onclick: () => finish(false) }), go];
  });
}

/** Runs an action. If it says it is locked, asks for the PIN and runs it again. @returns the result, or CANCELLED. */
async function guarded(work) {
  try { return await work(); } catch (e) {
    if (!/LOCKED/.test(plain(e))) throw e;
    return (await askPin()) ? work() : CANCELLED;
  }
}
