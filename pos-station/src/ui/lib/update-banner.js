'use strict';
/* The banner that says a newer version is ready, and installs it. */
let shownUpdate = null;

/** `info.local`: the POS runs on this computer, so the app updates itself (and says what it is doing). Otherwise the installer is opened for the person. */
function showUpdate(info) {
  shownUpdate = info;
  $('update').hidden = !info;
  if (!info) return;
  $('updateText').textContent = info.step || (info.local
    ? `Version ${info.version} is ready. Updating takes about a minute, and the POS is off meanwhile.${info.notes ? ` ${info.notes}` : ''}`
    : `A new version (${info.version}) of POS Station is ready.`);
  $('updateGo').classList.toggle('loading', !!info.step);
}

$('updateGo').onclick = async (e) => {
  const b = e.currentTarget; b.classList.add('loading');
  if (shownUpdate && !shownUpdate.local) $('updateText').textContent = 'Downloading the update. POS Station will close and the installer will open.';
  try { if ((await guarded(() => window.helper.installUpdate())) === CANCELLED) { b.classList.remove('loading'); showUpdate(shownUpdate); } }
  catch (err) { toast(plain(err), 'error'); b.classList.remove('loading'); showUpdate(shownUpdate); }
};
window.helper.onUpdate(showUpdate);
window.station.updateInfo().then((i) => showUpdate(i.update), () => {});
