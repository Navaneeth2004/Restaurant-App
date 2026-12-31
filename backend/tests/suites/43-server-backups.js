'use strict';
/** Suite: the server's own copies: a copy on demand, the status, keeping the newest few, and putting one restaurant back from a copy */
const fs = require('fs');
const os = require('os');
const path = require('path');
const cfg = require('../../src/config/env');
const nightly = require('../../src/services/backup/nightly');
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[server backups]');
  cfg.BACKUP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'pos-copies-'));
  cfg.BACKUP_KEEP = 2;
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '43');
  const A = X.A;

  r = await R.get('/api/root/backups');
  check('with no copy yet the status says so and warns', r.status === 200 && r.data.at === null && r.data.stale === true && r.data.count === 0, r.data);

  r = await R.post('/api/root/backups/run', {});
  check('a copy on demand works and is reported', r.status === 200 && r.data.count === 1 && r.data.stale === false && r.data.age_hours < 1, r.data);
  r = await R.get(`/api/root/restaurants/${X.id}/backups`);
  check('the restaurant has that copy', r.status === 200 && r.data.length === 1, r.data);
  const copy = r.data[0].name;
  check('no half-written copy is left behind', fs.readdirSync(cfg.BACKUP_DIR).every(n => !n.endsWith('.partial')));

  const before = (await A.get('/api/menu')).data.length;
  r = await A.post('/api/menu', { name: 'Added after the copy', price: 10, category_id: (await A.get('/api/categories')).data[0].id });
  check('a menu item is added after the copy', r.status === 201 || r.status === 200, r);
  const mid = (await A.get('/api/menu')).data.length;

  r = await R.post(`/api/root/restaurants/${X.id}/restore-backup`, { copy: '../etc' });
  check('a copy name that is not a real copy is refused', r.status === 404, r);
  r = await R.post(`/api/root/restaurants/${X.id}/restore-backup`, { copy });
  check('restoring the copy works', r.status === 200, r);
  await A.post('/api/staff/verify', { pin: X.pin });
  const after = (await A.get('/api/menu')).data.length;
  check('the data is back as it was when the copy was taken', mid === before + 1 && after === before, { before, mid, after });

  await nightly.runBackup(); await nightly.runBackup();
  check('only the newest copies are kept', nightly.finished(cfg.BACKUP_DIR).length === 2, nightly.finished(cfg.BACKUP_DIR));

  // the second place: copies and photos land there too, and a broken second place never breaks the first copy
  cfg.BACKUP_COPY_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'pos-second-'));
  fs.mkdirSync(cfg.FILES_DIR, { recursive: true });
  const photo = path.join(cfg.FILES_DIR, 'second-copy-test.txt');
  fs.writeFileSync(photo, 'photo');
  r = await R.post('/api/root/backups/run', {});
  const there = nightly.finished(cfg.BACKUP_COPY_DIR);
  check('a copy is also put in the second place, with the photos', there.length === 1 && fs.existsSync(path.join(cfg.BACKUP_COPY_DIR, there[0], 'accounts.db')) && fs.existsSync(path.join(cfg.BACKUP_COPY_DIR, 'files', 'second-copy-test.txt')), there);
  check('the status shows the second place', r.status === 200 && r.data.copy.dir === cfg.BACKUP_COPY_DIR && r.data.copy.at && r.data.copy.error === null, r.data);
  // photos: after a disk failure they exist only in the second place, and a restore from a copy brings the missing ones back
  const files = require('../../src/services/files/paths');
  const pic = path.join(files.uploadsDir(X.id), 'dish.jpg');
  fs.writeFileSync(pic, 'jpegbytes');
  await R.post('/api/root/backups/run', {});
  fs.rmSync(pic);
  const kept = path.join(files.uploadsDir(X.id), 'other.jpg');
  fs.writeFileSync(kept, 'live version');
  fs.writeFileSync(path.join(cfg.BACKUP_COPY_DIR, 'files', X.id, 'uploads', 'other.jpg'), 'older version');
  r = await R.post(`/api/root/restaurants/${X.id}/restore-backup`, { copy: nightly.copiesOf(X.id)[0].name });
  check('restoring from a copy brings back a photo the live folder lost', r.status === 200 && r.data.images_restored >= 1 && fs.readFileSync(pic, 'utf8') === 'jpegbytes', r);
  check('and never overwrites a photo that is already there', fs.readFileSync(kept, 'utf8') === 'live version');
  fs.rmSync(pic, { force: true }); fs.rmSync(kept, { force: true });
  await nightly.runBackup(); await nightly.runBackup();
  check('the second place keeps only the newest copies too', nightly.finished(cfg.BACKUP_COPY_DIR).length === 2, nightly.finished(cfg.BACKUP_COPY_DIR));
  const blocked = path.join(cfg.BACKUP_COPY_DIR, 'not-a-folder');
  fs.writeFileSync(blocked, 'x');
  cfg.BACKUP_COPY_DIR = path.join(blocked, 'inside');
  r = await R.post('/api/root/backups/run', {});
  check('if the second place cannot be written the first copy still succeeds and the problem is reported', r.status === 200 && r.data.count >= 1 && !!r.data.copy.error, r.data);
  fs.rmSync(path.dirname(blocked), { recursive: true, force: true });
  fs.rmSync(photo, { force: true });
  cfg.BACKUP_COPY_DIR = '';

  const lock = new Client(base);
  r = await lock.get('/api/root/backups');
  check('only root can see the copies', r.status === 401 || r.status === 403, r.status);
  fs.rmSync(cfg.BACKUP_DIR, { recursive: true, force: true });
};
