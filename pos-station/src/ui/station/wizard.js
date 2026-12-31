'use strict';
/* The wizard's screens: the three steps, and the loading screen while the restaurant is made. */

function renderWizard(force = false) {
  const box = $('wizard');
  draw(box, { step: wiz.step, error: wiz.error, appMode, dir: wiz.form.copyDir }, () => {
    wiz.boxes = {};
    const body = [stepOne, stepTwo, stepThree][wiz.step - 1]();
    const back = wiz.step === 1 ? el('span') : btn('Back', { onclick: () => go(wiz.step - 1) });
    const next = btn(wiz.step === 3 ? 'Finish' : 'Next', { kind: 'brand', onclick: nextStep });
    return [el('div', { className: 'steps' }, el('p', { className: 'muted small', textContent: `Step ${wiz.step} of 3` }), el('div', { className: 'bars' }, ...[1, 2, 3].map(n => el('i', { className: n <= wiz.step ? 'on' : '' })))),
      ...body, el('div', { className: 'actions' }, back, next)];
  }, force);
}

function go(step) {
  wiz.step = step; wiz.error = '';
  renderWizard(true);
  const first = $('wizard').querySelector('input'); if (first) first.focus();
}

function nextStep() {
  const bad = validate(wiz.step);
  const first = Object.keys(bad)[0];
  if (first) { const i = wiz.boxes[first].querySelector('input'); const d = i.closest('details'); if (d) d.open = true; i.focus(); return; }
  if (wiz.step < 3) go(wiz.step + 1); else void finishWizard();
}
$('wizard').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); nextStep(); } });

// ---- the loading screen: what is being done, one line each ----
const FINISH = [['save', 'Saving your settings'], ['owner', 'Creating your restaurant'], ['start', 'Starting the POS'], ['tablets', 'Allowing tablets and phones'], ['printers', 'Connecting your printers']];

function renderFinishing() {
  draw($('finishing'), wiz.items, () => [el('div', { className: 'spinner' }), el('h2', { textContent: 'Setting up your restaurant' }),
    el('p', { className: 'muted', textContent: 'The first time can take a minute. Please keep this window open.' }),
    el('ul', { className: 'finish-list' }, ...wiz.items.map(i => el('li', { className: i.state }, el('span', { className: 'mark' }), i.label)))]);
}
function mark(id, state) { wiz.items.find(i => i.id === id).state = state; renderFinishing(); }

/** Waits until the POS answers. */
async function untilRunning(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const s = (await window.station.info()).snapshot.server;
    if (s.state === 'running') return;
    if (s.state === 'blocked') throw new Error(s.message);
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('The POS did not start in time. Look at the Status tab.');
}

async function finishWizard() {
  const f = wiz.form;
  wiz.items = FINISH.filter(([id]) => (id !== 'tablets' || f.allow) && (id !== 'printers' || appMode === 'both')).map(([id, label]) => ({ id, label, state: 'wait' }));
  wiz.running = true; wiz.error = ''; layout();
  let at = 'save';
  const step = async (id, work) => { at = id; mark(id, 'now'); await work(); mark(id, 'done'); };
  try {
    await step('save', () => window.station.configure({ port: f.port, copyDir: f.copyDir }));
    await step('owner', () => window.station.createOwner({ restaurant: f.restaurant, adminName: f.adminName, email: f.email, phone: f.phone, password: f.password, adminPin: f.adminPin }));
    f.password = ''; f.repeat = ''; f.adminPin = '';
    await step('start', async () => { await window.station.start(); await untilRunning(120000); });
    if (f.allow) await step('tablets', async () => { try { await window.station.firewall(true); } catch (e) { toast(`The POS is ready, but tablets are still blocked: ${plain(e)}`, 'error'); } });
    if (appMode === 'both') await step('printers', async () => { try { state = await window.station.connectPrinters(); } catch (e) { toast(`Printers were not connected: ${plain(e)}`, 'error'); } });
    wiz.running = false; wiz.step = 1; showTab('status'); toast('The POS is ready');
  } catch (e) {
    wiz.running = false;
    if (at === 'save' || at === 'owner') { wiz.step = at === 'save' ? 2 : 1; wiz.error = plain(e); } else toast(plain(e), 'error');
    layout(); renderWizard(true);
  }
}
