'use strict';
/** Root console: the server's own nightly copies, a copy on demand, and putting ONE restaurant back from a copy. */
const express = require('express');
const access = require('../../middleware/access');
const { handle, fail } = require('../../lib/http');
const nightly = require('../../services/backup/nightly');
const { restoreFromDbFile, restorePhotosFromCopy } = require('../../services/backup/restore');
const audit = require('../../services/root/audit');
const confirm = require('../../services/root/confirm');
const { actorOf, restaurantOr404 } = require('./helpers');

const router = express.Router();

router.get('/backups', access.root, (req, res) => res.json(nightly.status()));

router.post('/backups/run', access.root, handle(async (req, res) => {
  const { restaurants } = await nightly.runBackup();
  audit.record(actorOf(req), 'backup.run', null, { restaurants });
  res.json(nightly.status());
}));

router.get('/restaurants/:id/backups', access.root, (req, res) => res.json(nightly.copiesOf(restaurantOr404(req).id)));

router.post('/restaurants/:id/restore-backup', access.root, handle((req, res) => {
  confirm.need(req);
  const r = restaurantOr404(req);
  const name = String((req.body || {}).copy || '');
  const file = nightly.copyFile(r.id, name);
  if (!file) fail(404, 'That copy does not hold this restaurant.');
  restoreFromDbFile(r.id, file);
  const imagesRestored = restorePhotosFromCopy(r.id);
  audit.record(actorOf(req), 'restaurant.restore_backup', r.id, { copy: name, images_restored: imagesRestored });
  res.json({ success: true, images_restored: imagesRestored });
}));

module.exports = router;
