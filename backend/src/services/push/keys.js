'use strict';
/** The server's web-push (VAPID) key pair: made once on first use and kept in the data folder, so every restart and every phone sees the same key. */
const fs = require('fs');
const path = require('path');
const webpush = require('web-push');
const cfg = require('../../config/env');

const FILE = path.join(cfg.DATA_DIR, 'push-keys.json');
let cached = null;

function load() {
  if (cached) return cached;
  try {
    const k = JSON.parse(fs.readFileSync(FILE, 'utf8'));
    if (k.publicKey && k.privateKey) { cached = k; return k; }
  } catch { /* none yet: make one below */ }
  cached = webpush.generateVAPIDKeys();
  fs.mkdirSync(cfg.DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(cached), { mode: 0o600 });
  return cached;
}

/** Push services want a contact for the sender: the operator's support contact when it is an email or a web address. */
function subject() {
  const c = cfg.SUPPORT_CONTACT;
  if (/^https?:\/\//.test(c)) return c;
  return /^[^\s@]+@[^\s@]+$/.test(c) ? `mailto:${c}` : 'https://localhost';
}

module.exports = { load, subject };
