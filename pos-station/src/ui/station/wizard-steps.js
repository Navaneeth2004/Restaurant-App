'use strict';
/* First-time setup of the POS on this computer: what is asked in each of the three steps, and the checks on the answers (the same rules the server applies). */
const wiz = { step: 1, running: false, error: '', items: [], boxes: {}, form: { restaurant: '', adminName: '', email: '', phone: '', password: '', repeat: '', adminPin: '', port: '4000', copyDir: '', allow: true } };

const SEQUENCES = ['0123', '1234', '2345', '3456', '4567', '5678', '6789', '9876', '8765', '7654', '6543', '5432', '4321', '3210'];
const RULES = {
  restaurant: (v) => (v.trim() ? '' : 'Enter the restaurant name.'),
  adminName: (v) => (v.trim() ? '' : 'Enter your name.'),
  email: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? '' : 'Enter a valid email address.'),
  phone: (v) => { const n = v.replace(/\D/g, '').length; return n >= 7 && n <= 15 ? '' : 'Enter a valid phone number.'; },
  password: (v) => (v.length < 8 ? 'Use at least 8 characters.' : ''),
  repeat: (v) => (v === wiz.form.password ? '' : 'The two passwords are not the same.'),
  adminPin: (v) => (!/^\d{4,6}$/.test(v) ? 'The PIN must be 4 to 6 digits.' : /^(\d)\1+$/.test(v) || SEQUENCES.includes(v) ? 'Choose a less predictable PIN.' : ''),
  port: (v) => (Number.isInteger(Number(v)) && (Number(v) === 80 || (v >= 1024 && v <= 65535)) ? '' : 'Choose a port between 1024 and 65535, or 80. The usual one is 4000.'),
};
const KEYS = { 1: ['restaurant', 'adminName', 'phone', 'email', 'password', 'repeat', 'adminPin'], 2: ['port'], 3: [] };

/** @returns { key: message } for what is wrong in this step, and shows it under the field. */
function validate(step) {
  const bad = {};
  for (const key of KEYS[step]) {
    const message = RULES[key](wiz.form[key]);
    if (message) bad[key] = message;
    if (wiz.boxes[key]) showError(wiz.boxes[key], message);
  }
  return bad;
}

/** A text box tied to the form: typing saves the answer and takes the red message away. */
function bound(key, label, props = {}, hint = '') {
  const i = props.type === 'password' ? null : input({ value: wiz.form[key], ...props });
  const made = i ? { box: field(label, i, { hint }), input: i } : passwordField(label, hint);
  made.input.value = wiz.form[key];
  made.input.oninput = (e) => { wiz.form[key] = e.target.value; showError(made.box, ''); };
  wiz.boxes[key] = made.box;
  return made.box;
}

const alertIf = () => (wiz.error ? [alertBox('bad', wiz.error)] : []);

function stepOne() {
  return [el('div', {}, el('h2', { textContent: 'Your restaurant' }), el('p', { className: 'muted', textContent: 'You will sign in to the POS with this email and password. The PIN is for the admin screens.' })), ...alertIf(),
    el('div', { className: 'alert info' }, el('span', { className: 'grow', textContent: 'Moving from another computer? Use the file you made there instead of filling this in.' }), btn('Use the file', { small: true, run: () => loadMoveFile(false) })),
    el('div', { className: 'grid2' },
      el('div', { className: 'wide' }, bound('restaurant', 'Restaurant name', { maxLength: 60 })),
      bound('adminName', 'Your name', { maxLength: 40 }), bound('phone', 'Phone number', { type: 'tel' }),
      el('div', { className: 'wide' }, bound('email', 'Email', { type: 'email' })),
      bound('password', 'Password', { type: 'password' }, 'At least 8 characters.'), bound('repeat', 'Repeat the password', { type: 'password' }),
      el('div', { className: 'wide' }, bound('adminPin', 'Admin PIN', { type: 'password', inputMode: 'numeric', maxLength: 6 }, '4 to 6 digits. It opens the admin screens and unlocks risky buttons in this app.')))];
}

function stepTwo() {
  const allow = switchControl({ on: wiz.form.allow, label: 'Let tablets and phones open the POS', change: async (on) => { wiz.form.allow = on; } });
  return [el('div', {}, el('h2', { textContent: 'Tablets and phones' }), el('p', { className: 'muted', textContent: 'Waiters and managers open the POS from their own devices on your Wi-Fi.' })), ...alertIf(),
    switchRow('Let tablets and phones open the POS', 'Windows will ask once for permission. If the Wi-Fi is set to Public, it is changed to Private.', allow),
    el('details', { className: 'advanced' }, el('summary', { textContent: 'Advanced' }), bound('port', 'Port', { type: 'number', min: 80, max: 65535 }, 'Leave this as 4000 unless you were told otherwise.'))];
}

function stepThree() {
  const place = el('div', { className: 'pathbox', textContent: wiz.form.copyDir || 'No folder chosen. You can do this later.' });
  const pick = btn(wiz.form.copyDir ? 'Change folder' : 'Choose a folder or drive', { onclick: async () => {
    const dir = await window.station.pickFolder();
    if (dir) { wiz.form.copyDir = dir; renderWizard(true); }
  } });
  return [el('div', {}, el('h2', { textContent: 'Keep your data safe' }), el('p', { className: 'muted', textContent: 'A backup is made every night on this computer. Also choose a USB drive or a OneDrive or Google Drive folder, so the data survives if this computer fails.' })), ...alertIf(),
    place, el('div', { className: 'row' }, pick),
    ...(appMode === 'both' ? [el('p', { className: 'hint', textContent: 'The printers on this computer are connected for you. You choose which printer prints what in the Printers tab afterwards.' })] : [])];
}
