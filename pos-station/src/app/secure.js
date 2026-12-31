'use strict';
/** The device key is kept encrypted with Windows when possible. */
const { safeStorage } = require('electron');
const ctx = require('./ctx');

const lockKey = (key) => (safeStorage.isEncryptionAvailable() ? `enc:${safeStorage.encryptString(key).toString('base64')}` : `raw:${key}`);
function unlockKey(stored) {
  if (!stored) return '';
  if (stored.startsWith('enc:')) { try { return safeStorage.decryptString(Buffer.from(stored.slice(4), 'base64')); } catch { return ''; } }
  return stored.replace(/^raw:/, '');
}
const paired = () => !!(ctx.cfg.serverUrl && unlockKey(ctx.cfg.deviceKey));

module.exports = { lockKey, unlockKey, paired };
