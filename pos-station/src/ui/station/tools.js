'use strict';
/* The Tools tab: check the setup, send logs to support, change the port, reset the owner's password, change what this computer is for. */

function checkRows(list) {
  return list.map(c => el('div', { className: 'check' }, dot(c.level), el('div', {}, el('b', { textContent: c.label }), el('span', { className: 'muted', textContent: c.detail }))));
}

function checkCard() {
  const results = el('div');
  return card('Is everything working?', el('p', { className: 'muted', textContent: 'Looks at the POS, the network, the firewall and the backups, and says what to fix.' }),
    el('div', { className: 'row' }, btn('Check my setup', { kind: 'brand', run: async () => results.replaceChildren(...checkRows(await window.station.checks())) })), results);
}

function portCard(s) {
  const port = input({ type: 'number', value: s.port, min: 1024, max: 65535 });
  return card('Port', el('p', { className: 'muted', textContent: 'The number at the end of the address. Leave it at 4000 unless another program uses it.' }),
    el('div', { className: 'grid2' }, field('Port', port)),
    el('div', { className: 'row' }, btn('Save and restart', { run: async () => {
      const r = await window.station.configure({ port: port.value, copyDir: s.copyDir });
      toast(r.portChanged ? 'Saved. Tablets must use the new address: turn "Allow tablets and phones" off and on again in the Network tab.' : 'Saved');
    } })));
}

function resetCard() {
  const email = field('Owner\'s email', input({ type: 'email', placeholder: 'owner@example.com' }));
  const pass = passwordField('New password', 'At least 8 characters');
  const again = passwordField('Repeat the new password', '');
  return card('Forgot the owner\'s password?', el('p', { className: 'muted', textContent: 'This computer has no email service, so a forgotten password is set here. It asks for the admin PIN first.' }),
    email, pass.box, again.box, el('div', { className: 'row' }, btn('Reset password', { run: async () => {
      const bad = pass.input.value.length < 8 ? 'The password must be at least 8 characters.' : '';
      showError(pass.box, bad); showError(again.box, !bad && again.input.value !== pass.input.value ? 'The two passwords are not the same.' : '');
      if (bad || again.input.value !== pass.input.value) return CANCELLED;
      const r = await window.station.resetPassword(email.querySelector('input').value, pass.input.value);
      pass.input.value = ''; again.input.value = ''; return r;
    }, done: 'Password changed' })));
}

function renderTools() {
  const modes = { both: 'Run the POS here and print from here', server: 'Run the POS here', helper: 'Only print' };
  draw($('tab-tools'), { appMode, port: snap && snap.port, copyDir: snap && snap.copyDir }, () => {
    const select = choice(Object.entries(modes), appMode, () => {});
    const parts = appMode !== 'helper' && snap ? [checkCard(), portCard(snap), resetCard(),
      card('After a power cut', el('p', { className: 'muted', textContent: 'This app starts with Windows and starts the POS by itself. For that to happen with nobody there, Windows must sign in by itself too: press Windows + R, type netplwiz, untick "Users must enter a user name and password", and confirm.' })),
      updateCard(), moveCard(),
      card('Folders', el('div', { className: 'row' }, btn('Open the data folder', { onclick: () => window.station.openFolder('data') }), btn('Open the logs folder', { onclick: () => window.station.openFolder('logs') })))] : [];
    const version = el('p', { className: 'muted small' });
    window.station.version().then(v => { version.textContent = `POS Station ${v}`; });
    return [...parts,
      card('Send information to support', el('p', { className: 'muted', textContent: 'Makes one zip file on your Desktop with the logs and a setup check. It has no passwords and no customer data. Send it to whoever supports your POS.' }),
        el('div', { className: 'row' }, btn('Make a file for support', { run: async () => { toast(`Saved to your Desktop: ${await window.station.support()}`); } }))),
      card('What this computer is for', field('Mode', select), el('div', { className: 'row' }, btn('Change', { run: () => changeMode(select.value), done: 'Changed' }))), version];
  });
}
