'use strict';
const path = require('path');
const cfg = require('../../config/env');
const nightly = require('../../services/backup/nightly');

module.exports = {
  'backup-all': {
    usage: 'backup-all [folder]               consistent copy of accounts.db + every restaurant DB (keeps the newest 14)',
    async run([folder]) {
      const { dir, restaurants: n } = await nightly.runBackup(path.resolve(folder || cfg.BACKUP_DIR));
      console.log(`Backed up accounts + ${n} restaurant DB(s) to ${dir}`);
      console.log('Photos are in DATA_DIR/files — copy that folder too (rsync / rclone).');
    },
  },
};
