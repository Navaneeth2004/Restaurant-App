'use strict';
/** Suite: root export / import (plain and encrypted), and bringing a deleted restaurant back on a "new server" */
const AdmZip = require('adm-zip');

module.exports = async (t) => {
  const { base, check, Client } = t;
  const PW = 'rootpassword1';
  let r;

  console.log('\n[root export / import]');
  const R = new Client(base);
  await R.post('/api/root/login', { phone: '9999900000', password: PW });
  const importFile = (buf, name, fields) => {
    const fd = new FormData();
    fd.append('file', new Blob([buf]), name);
    for (const [k, v] of Object.entries(fields)) fd.append(k, v);
    return R.call('POST', '/api/root/import', fd);
  };

  r = await R.post('/api/root/export', { tenants: true });
  check('export needs the root password', r.status === 403, r);
  r = await R.post('/api/root/export', { password: 'wrong', tenants: true });
  check('a wrong root password is refused', r.status === 403, r);

  r = await R.post('/api/root/export', { password: PW, tenants: true, tickets: true, audit: true });
  check('export is a zip', r.status === 200 && Buffer.isBuffer(r.data), r.status);
  const zip = new AdmZip(r.data);
  const names = zip.getEntries().map(e => e.entryName);
  const diner = JSON.parse(zip.readAsText('restaurants.json')).find(x => x.name === 'Test Diner');
  check('it holds the restaurants, owners, subscriptions, switches, tickets, audit and each restaurant database',
    ['manifest.json', 'subscriptions.json', 'switches.json', 'owners.json', 'restaurants.json', 'tickets.json', 'audit.json', `tenants/${diner.id}.db`].every(n => names.includes(n)), names);
  check('root accounts and devices never travel in the file', !zip.readAsText('owners.json').includes('"role": "root"') && !names.some(n => /device/i.test(n)));

  r = await R.post('/api/root/export', { password: PW, passphrase: 'short' });
  check('a short passphrase is refused', r.status === 400, r);
  r = await R.post('/api/root/export', { password: PW, passphrase: 'correct horse', tenants: true });
  check('an encrypted export starts with the POSX marker', r.status === 200 && Buffer.isBuffer(r.data) && r.data.subarray(0, 4).toString() === 'POSX', r.status);
  const encrypted = r.data;

  r = await importFile(encrypted, 'x.zip.enc', { password: 'wrong' });
  check('import needs the root password too', r.status === 403, r);
  r = await importFile(encrypted, 'x.zip.enc', { password: PW });
  check('an encrypted file without its passphrase is refused', r.status === 400, r);
  r = await importFile(encrypted, 'x.zip.enc', { password: PW, passphrase: 'not the one' });
  check('a wrong passphrase is refused', r.status === 400, r);
  r = await importFile(Buffer.from('hello'), 'x.zip', { password: PW });
  check('a file that is not an export is refused', r.status === 400, r);
  r = await importFile(encrypted, 'x.zip.enc', { password: PW, passphrase: 'correct horse' });
  check('importing onto the same server changes nothing (everything exists already)',
    r.status === 200 && r.data.restaurants.added === 0 && r.data.restaurants.skipped >= 1 && r.data.errors.length === 0, r.data);

  // the "new server" case: delete the restaurant, then bring it back from the file
  r = await R.del(`/api/root/restaurants/${diner.id}`, { confirm_name: 'Test Diner', password: PW });
  check('restaurant deleted', r.status === 200, r);
  r = await importFile(encrypted, 'x.zip.enc', { password: PW, passphrase: 'correct horse' });
  check('import brings it back with its data', r.status === 200 && r.data.restaurants.added >= 1 && r.data.restaurants.data_restored >= 1 && r.data.errors.length === 0, r.data);
  r = await R.get(`/api/root/restaurants/${diner.id}`);
  check('same id, owner and orders as before', r.status === 200 && r.data.owner && r.data.counts.orders_total >= 1 && r.data.status === 'active', r.data);
};
