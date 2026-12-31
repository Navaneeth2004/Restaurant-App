'use strict';
/* The Backups tab: back up now, put a copy back, and the second place (a USB drive or a OneDrive / Google Drive folder). */

function copyRow(c) {
  const restore = btn('Restore', { small: true, onclick: async () => {
    const yes = await confirmBox({ title: 'Put this backup back?', text: `The POS goes back to how it was on ${when(c.at)}. Everything entered after that is replaced. A fresh backup of the present is taken first, and the POS restarts.`, yes: 'Restore', danger: true });
    if (yes) busy(restore, () => window.station.restore(c.name), 'Backup restored');
  } });
  return el('div', { className: 'kv' }, el('span', { className: 'k', textContent: `${when(c.at)}  ·  ${c.mb} MB` }), restore);
}

function secondPlace(s) {
  const sec = s.second;
  const pick = btn(sec ? 'Change folder' : 'Choose a folder or drive', { kind: sec ? '' : 'brand', onclick: async () => {
    const dir = await window.station.pickFolder();
    if (dir) busy(pick, () => window.station.configure({ port: s.port, copyDir: dir }), 'Saved');
  } });
  const clear = btn('Stop copying there', { kind: 'ghost', run: () => window.station.configure({ port: s.port, copyDir: '' }), done: 'Saved' });
  return card('A second place (recommended)',
    el('p', { className: 'muted', textContent: 'A copy on this same computer is lost if the computer fails. Also copy to a USB drive, or to a OneDrive or Google Drive folder, which keeps it in the cloud.' }),
    el('div', { className: 'pathbox', textContent: sec ? sec.dir : 'No folder chosen yet' }),
    ...(sec && sec.missing ? [alertBox('bad', 'This folder cannot be found. Is the USB drive plugged in?')] : []),
    ...(sec && !sec.missing ? [row('Newest copy there', dot(sec.stale ? 'warn' : 'ok'), sec.at ? agoEl(sec.at) : 'none yet')] : []),
    el('div', { className: 'row' }, pick, ...(sec ? [clear] : [])));
}

function renderBackups() {
  const s = snap;
  if (!s) return;
  draw($('tab-backups'), s, () => {
    const b = s.backup;
    const warn = [];
    if (b.count === 0) warn.push('There is no backup yet.');
    else if (b.stale) warn.push(`The last backup is ${count(b.ageHours, 'hour', 'hours')} old. The POS makes one every night while this computer is on.`);
    if (b.lowDisk) warn.push(`Only ${b.freeGb} GB is free on this computer's disk. Free some space or backups may fail.`);
    return [
      card('Backups on this computer',
        row('Last backup', dot(b.stale ? 'warn' : 'ok'), b.at ? agoEl(b.at) : 'none'), row('Copies kept', String(b.count)), row('Free disk space', b.freeGb === null ? 'unknown' : `${b.freeGb} GB`),
        ...warn.map(w => alertBox('warn', w)),
        el('div', { className: 'row' }, btn('Back up now', { kind: 'brand', run: () => window.station.backupNow(), done: 'Backup finished' }))),
      secondPlace(s),
      card('Put a backup back', ...(b.list && b.list.length ? [el('div', { className: 'copies' }, ...b.list.map(copyRow))] : [el('p', { className: 'muted', textContent: 'No backups to restore yet.' })])),
    ];
  });
}
