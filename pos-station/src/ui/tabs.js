'use strict';
/* Which screen is showing: the first-run choice, the set-up wizard, or the tabs. Starts everything. */

const TABS = { status: 'Status', printers: 'Printers', network: 'Network', backups: 'Backups', tools: 'Tools' };
let current = 'status';
const tabsFor = () => (appMode === 'helper' ? ['printers', 'tools'] : appMode === 'server' ? ['status', 'network', 'backups', 'tools'] : ['status', 'printers', 'network', 'backups', 'tools']);
/** The POS is on this computer but it is not yet known whether a restaurant exists (the first start reads the data, which can take a while). */
const isLoading = () => appMode !== '' && appMode !== 'helper' && (!snap || snap.restaurants === null);
const needsWizard = () => appMode !== 'helper' && !!snap && (wiz.running || (!!snap.restaurants && snap.restaurants.length === 0));

function showTab(name) { current = name; layout(); }

function renderTabs(names) {
  draw($('tabs'), { names, current }, () => names.map(n => {
    const b = el('button', { type: 'button', role: 'tab', textContent: TABS[n], onclick: () => showTab(n) });
    b.setAttribute('aria-selected', String(n === current)); b.tabIndex = n === current ? 0 : -1;
    return b;
  }));
}
$('tabs').addEventListener('keydown', (e) => {
  const names = tabsFor(); const i = names.indexOf(current);
  const to = e.key === 'ArrowRight' ? names[(i + 1) % names.length] : e.key === 'ArrowLeft' ? names[(i + names.length - 1) % names.length] : '';
  if (to) { e.preventDefault(); showTab(to); $('tabs').querySelector('[aria-selected="true"]').focus(); }
});

function headerPill() {
  const pill = $('pill');
  if (appMode === 'helper') return;   // showStatus (printers) writes it
  pill.hidden = appMode === '' || isLoading() || needsWizard() || !snap;   // nothing to report before the POS exists
  if (pill.hidden) return;
  pill.className = `pill ${snap.level}`;
  pill.textContent = { ok: 'All good', warn: 'Needs a look', bad: 'A problem' }[snap.level];
  pill.title = (RUN[snap.server.state] || RUN.stopped)[1];
}

function layout() {
  const loading = isLoading();
  const wizard = !loading && needsWizard();
  const finishing = wizard && wiz.running;
  $('choose').hidden = appMode !== '';
  $('loading').hidden = !loading;
  $('wizard').hidden = !wizard || finishing;
  $('finishing').hidden = !finishing;
  $('tabs').hidden = appMode === '' || wizard || loading;
  const names = tabsFor();
  if (!names.includes(current)) current = names[0];
  document.querySelectorAll('main > [role=tabpanel]').forEach(t => { t.hidden = loading || wizard || appMode === '' || t.id !== `tab-${current}`; });
  if (appMode !== '') renderTabs(names);
  if (loading) renderLoading(); else if (finishing) renderFinishing(); else if (wizard) renderWizard();
  else if (current === 'status') renderStatus();
  else if (current === 'network') renderNetwork();
  else if (current === 'backups') renderBackups();
  else if (current === 'tools') renderTools();
  renderAddressBanner(); renderNotice(); headerPill();
  if (appMode !== 'helper' && snap) $('restaurant').textContent = snap.restaurants && snap.restaurants[0] ? snap.restaurants[0].name : '';
}

function renderLoading() {
  const failed = snap && snap.startError;
  $('loadingTitle').textContent = failed ? 'The POS could not start yet' : 'Getting ready…';
  $('loadingText').textContent = failed ? snap.startError : 'The first start can take up to a minute while Windows checks the new program. This only happens once.';
  $('loadingRetry').hidden = !failed;
  $('loading').querySelector('.spinner').hidden = !!failed;
}
$('loadingRetry').onclick = (e) => busy(e.currentTarget, () => window.station.retry());

/** Changes what this computer is for and shows the new screen at once (the server may still be getting ready). */
async function changeMode(mode) { await window.station.setMode(mode); await refreshAll(); }
document.querySelectorAll('.choice').forEach(b => { b.onclick = () => busy(b, () => changeMode(b.dataset.mode)); });

/** Called when the main program says the mode changed. The window is drawn first; the printers load behind it. */
async function refreshAll() {
  const info = await window.station.info();
  appMode = info.mode; snap = info.snapshot;
  layout();
  if (appMode !== 'server') loadPrinters().then(layout, () => {});
}

// ---- dark and light, like the POS website ----
function drawThemeButton() {
  const light = document.documentElement.dataset.theme === 'light';
  const b = el('button', { type: 'button', className: 'btn btn-ghost btn-sm themebtn', title: 'Switch between dark and light', onclick: () => setTheme(light ? 'dark' : 'light') }, icon(light ? 'sun' : 'moon'), light ? 'Light' : 'Dark');
  $('themeSlot').replaceChildren(b);
}
function setTheme(name) {
  document.documentElement.dataset.theme = name; localStorage.setItem('pos-station-theme', name);
  void window.station.setTheme(name); drawThemeButton();
}

window.station.onChange((s) => { snap = s; layout(); });
window.station.onMode(() => { void refreshAll(); });
window.station.onDo((what) => { if (what === 'quit') busy(el('button'), () => window.station.quit()); });
drawThemeButton(); void window.station.setTheme(document.documentElement.dataset.theme);
void refreshAll();
