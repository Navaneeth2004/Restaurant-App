'use strict';
/* Moving the restaurant to another computer, and updating POS Station: the cards in Tools, and loading a file on the new computer. */

const MOVE_STEPS = [['file', 'Opening the file and putting your restaurant here'], ['start', 'Starting the POS'], ['tablets', 'Allowing tablets and phones'], ['printers', 'Connecting your printers']];

/** Loads a file made by "Move to another computer". On a computer that already has a restaurant it asks first: that data is put aside, not deleted. */
async function loadMoveFile(replacing) {
  if (replacing && !(await askPin())) return CANCELLED;
  const file = await window.station.pickMoveFile();
  if (!file) return CANCELLED;
  if (replacing && !(await confirmBox({ title: 'Use the restaurant from the file?', text: 'What is on this computer now is put aside in a folder (nothing is deleted) and replaced by the data in the file.', yes: 'Use the file', danger: true }))) return CANCELLED;
  wiz.items = MOVE_STEPS.filter(([id]) => id !== 'printers' || appMode === 'both').map(([id, label]) => ({ id, label, state: 'wait' }));
  wiz.running = true; wiz.error = ''; layout();
  const step = async (id, work) => { mark(id, 'now'); await work(); mark(id, 'done'); };
  try {
    await step('file', () => window.station.importMove(file));
    await step('start', () => untilRunning(120000));
    await step('tablets', async () => { try { await window.station.firewall(true); } catch (e) { toast(`The POS is ready, but tablets are still blocked: ${plain(e)}`, 'error'); } });
    if (appMode === 'both') await step('printers', async () => { try { state = await window.station.connectPrinters(); } catch (e) { toast(`Printers were not connected: ${plain(e)}`, 'error'); } });
    wiz.running = false; wiz.step = 1; showTab('status'); toast('Your restaurant is ready on this computer');
  } catch (e) { wiz.running = false; layout(); toast(plain(e), 'error'); }
  return undefined;
}

function moveCard() {
  const result = el('div', { className: 'stack' });
  return card('Move to another computer',
    el('p', { className: 'muted', textContent: 'Makes one file with everything: the menu, orders, staff, photos and sign-ins. On the new computer, install POS Station and press "Use the file" on the first screen. Install the same or a newer version there.' }),
    el('div', { className: 'row' },
      btn('Make the file', { kind: 'brand', run: async () => {
        if (!(await confirmBox({ title: 'Make the file to move?', text: 'The POS is off for a minute or two while the file is made, then it starts again by itself.', yes: 'Make the file' }))) return CANCELLED;
        const zip = await window.station.exportMove();
        result.replaceChildren(alertBox('info', 'The file is ready on your Desktop. Copy it to the new computer with a USB stick. Once the new computer works, press Stop on the Status tab here: two computers must not run the same restaurant.'), el('div', { className: 'pathbox', textContent: zip }));
        return zip;
      }, done: 'The file is on your Desktop' }),
      btn('Use a file from another computer', { run: () => loadMoveFile(true) })),
    result);
}

function updateCard() {
  const text = el('p', { className: 'muted', textContent: 'POS Station looks for a new version by itself. When one is ready, a bar appears at the top with an Update now button. It makes a safety copy of your data first, and your menu, orders and staff stay.' });
  const check = btn('Check for updates', { run: async () => {
    const r = await window.station.checkUpdate();
    toast(r.available ? `Version ${r.version} is ready. Press Update now at the top.` : 'You have the newest version.');
  } });
  const row = el('div', { className: 'row' }, check);
  void window.station.updateInfo().then((i) => { if (!i.configured) { text.textContent = 'Automatic updates are not switched on in this version. A new version comes as a new installer: run it on this computer over the old one, and your data stays.'; row.hidden = true; } });
  return card('Updating the POS', text, row);
}
