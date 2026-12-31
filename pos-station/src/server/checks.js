'use strict';
/**
 * "Check my setup": a plain list of what is fine and what is not, each with what to do. It only looks; it changes nothing.
 * Every item: { id, label, level: 'ok'|'warn'|'bad', detail }.
 */
const fs = require('fs');

const item = (id, label, level, detail) => ({ id, label, level, detail });

/**
 * @param o { paths, dataPaths, settings, supervisor, firewall: {open}, networks: [{name, category}], addresses: [], backup, second, firewallPort }
 */
function evaluate(o) {
  const out = [];
  out.push(o.paths.ready
    ? item('files', 'Program files', 'ok', 'The server and the screens are installed.')
    : item('files', 'Program files', 'bad', 'Part of the program is missing. Run the POS Station installer again.'));

  let writable = true;
  try { fs.mkdirSync(o.dataPaths.data, { recursive: true }); fs.accessSync(o.dataPaths.data, fs.constants.W_OK); } catch { writable = false; }
  out.push(writable ? item('data', 'Data folder', 'ok', o.dataPaths.data) : item('data', 'Data folder', 'bad', `Cannot write to ${o.dataPaths.data}. Windows or an antivirus may be blocking it.`));

  const state = o.supervisor.state;
  out.push(state === 'running' ? item('server', 'POS server', 'ok', `Running on port ${o.settings.port}.`)
    : state === 'blocked' ? item('server', 'POS server', 'bad', o.supervisor.message)
      : item('server', 'POS server', 'bad', state === 'stopped' ? 'It is stopped. Press Start on the Status tab.' : (o.supervisor.message || 'It is starting.')));

  out.push(o.firewall.open ? item('firewall', 'Tablets and phones', 'ok', 'Windows allows other devices on your network to connect.')
    : item('firewall', 'Tablets and phones', 'warn', 'Windows blocks other devices. Press "Allow tablets and phones" on the Network tab.'));

  const publicNet = (o.networks || []).filter(n => n.category === 'Public');
  if (publicNet.length) out.push(item('network', 'Network type', 'warn', `"${publicNet[0].name}" is set to Public, so tablets and phones are blocked. Press "Make it Private" on the Network tab.`));
  else out.push(item('network', 'Network type', 'ok', 'The network is private.'));

  out.push(o.addresses.length ? item('address', 'Network address', 'ok', o.addresses[0].address)
    : item('address', 'Network address', 'bad', 'This PC has no network address. Check the Wi-Fi or cable.'));

  const b = o.backup;
  out.push(b.count === 0 ? item('backup', 'Backups', 'warn', 'No backup yet. Press "Back up now" on the Backups tab.')
    : b.stale ? item('backup', 'Backups', 'warn', `The last backup is ${b.ageHours} hours old.`)
      : item('backup', 'Backups', 'ok', `The last backup was ${b.ageHours} hours ago.`));
  out.push(b.lowDisk ? item('disk', 'Disk space', 'warn', `Only ${b.freeGb} GB is free on the disk with the backups.`) : item('disk', 'Disk space', 'ok', b.freeGb === null ? 'Not known.' : `${b.freeGb} GB free.`));
  if (o.second) out.push(o.second.missing ? item('second', 'Second backup place', 'warn', `${o.second.dir} cannot be found. Is the USB drive plugged in?`) : item('second', 'Second backup place', o.second.stale ? 'warn' : 'ok', o.second.stale ? 'It has no recent copy.' : o.second.dir));
  else out.push(item('second', 'Second backup place', 'warn', 'None. A USB drive or a OneDrive or Google Drive folder keeps your data safe if this PC fails.'));
  return out;
}

module.exports = { evaluate };
