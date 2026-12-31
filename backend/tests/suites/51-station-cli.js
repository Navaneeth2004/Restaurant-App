'use strict';
/** Suite: the admin commands the POS Station app uses on a restaurant's own PC (an owner made without an email code, a printer code, a copy put back) */
const { Readable } = require('stream');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cfg = require('../../src/config/env');
const nightly = require('../../src/services/backup/nightly');
const commands = require('../../src/cli/commands/station');

/** Runs a command and returns the JSON line it printed. `secrets` is what the app sends on stdin (never on the command line). */
async function run(name, args, secrets) {
  const lines = [];
  const real = console.log;
  console.log = (line) => lines.push(line);
  try { await commands[name].run(args, Readable.from([typeof secrets === 'string' ? secrets : JSON.stringify(secrets || {})])); } finally { console.log = real; }
  return JSON.parse(lines[lines.length - 1]);
}
const fails = async (name, args, secrets) => { try { await run(name, args, secrets); return null; } catch (e) { return e.message; } };

module.exports = async (t) => {
  const { check, Client, base } = t;
  let r;

  console.log('\n[station commands]');
  const made = await run('create-owner', ['--email', 'Local@Test.example', '--phone', '9111111111', '--restaurant', 'Local Cafe', '--admin-name', 'Asha', '--stdin'], { password: 'localpass99', 'admin-pin': '2468' });
  check('an owner and restaurant are made with no email code, the password and PIN coming on stdin', typeof made.id === 'string' && made.email === 'local@test.example', made);

  const L = new Client(base);
  r = await L.post('/api/auth/owner/login', { email: 'local@test.example', password: 'localpass99' });
  check('that owner signs in at once (the email counts as verified)', r.status === 200 && r.data.restaurant && r.data.restaurant.id === made.id, r);
  r = await L.post('/api/staff/verify', { pin: '2468' });
  check('the admin PIN works', r.status === 200, r);

  check('the same email is refused', /already exists/.test(await fails('create-owner', ['--email', 'local@test.example', '--phone', '9122222222', '--password', 'localpass99', '--restaurant', 'X', '--admin-name', 'A', '--admin-pin', '2468'])));
  check('a weak PIN is refused', !!(await fails('create-owner', ['--email', 'b@test.example', '--phone', '9133333333', '--password', 'localpass99', '--restaurant', 'X', '--admin-name', 'A', '--admin-pin', '1234'])));
  check('a short password is refused', !!(await fails('create-owner', ['--email', 'c@test.example', '--phone', '9144444444', '--password', 'x', '--restaurant', 'X', '--admin-name', 'A', '--admin-pin', '2468'])));

  await run('reset-owner-password', ['--email', 'local@test.example', '--stdin'], { password: 'newlocalpass1' });
  r = await new Client(base).post('/api/auth/owner/login', { email: 'local@test.example', password: 'localpass99' });
  check('the old password stops working after a reset', r.status === 401, r);
  r = await new Client(base).post('/api/auth/owner/login', { email: 'local@test.example', password: 'newlocalpass1' });
  check('the new password works', r.status === 200, r);
  check('a reset for an unknown email is refused', !!(await fails('reset-owner-password', ['--email', 'nobody@test.example', '--stdin'], { password: 'newlocalpass1' })));
  check('stdin that is not JSON is refused', /JSON/.test(await fails('reset-owner-password', ['--email', 'local@test.example', '--stdin'], 'not json')));
  check('--stdin without the password is refused', !!(await fails('reset-owner-password', ['--email', 'local@test.example', '--stdin'], {})));

  check('the admin PIN is recognised', (await run('verify-admin-pin', ['--stdin'], { pin: '2468' })).ok === true);
  check('a wrong PIN is not', (await run('verify-admin-pin', ['--stdin'], { pin: '9753' })).ok === false);
  check('a PIN with nothing sent is refused', !!(await fails('verify-admin-pin', ['--stdin'], {})));

  const code = await run('helper-code', [made.id]);
  check('a printer code is made', /^\d{6}$/.test(code.code) && code.role_lock === 'printer', code);
  r = await new Client(base).post('/api/auth/device/pair-helper', { code: code.code, device_name: 'This PC' });
  check('the code pairs a print helper', r.status === 200 && r.data.linked, r);

  const status = await run('station-status', []);
  const mine = status.restaurants.find(x => x.id === made.id);
  check('the status lists the restaurant with no order yet', !!mine && mine.last_order_at === null, status);

  cfg.BACKUP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'pos-station-'));
  await nightly.runBackup();
  const copy = nightly.finished(cfg.BACKUP_DIR)[0];
  const before = (await L.get('/api/menu')).data.length;
  const cat = await L.post('/api/categories', { name: 'Starters' });
  await L.post('/api/menu', { name: 'After the copy', price: 10, category_id: cat.data.id });
  const done = await run('restore-copy', [made.id, copy]);
  check('a copy is put back', done.restored === copy, done);
  const L2 = new Client(base);
  await L2.post('/api/auth/owner/login', { email: 'local@test.example', password: 'newlocalpass1' });
  await L2.post('/api/staff/verify', { pin: '2468' });
  check('the data is back as it was at the copy', (await L2.get('/api/menu')).data.length === before);
  check('taking the safety copy did not delete the copy', nightly.finished(cfg.BACKUP_DIR).includes(copy));
  check('a copy that is not real is refused', !!(await fails('restore-copy', [made.id, '../etc'])));
};
