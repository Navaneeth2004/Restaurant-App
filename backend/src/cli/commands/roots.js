'use strict';
const owners = require('../../repositories/central/owners.repo');
const providers = require('../../services/auth/providers');
const { uuid } = require('../../lib/crypto');
const { normalizeEmail } = require('../../lib/email');
const { must } = require('./helpers');

const emailOf = (input) => { const e = normalizeEmail(input); must(e, 'That is not a valid email address'); return e; };

module.exports = {
  'create-root': {
    usage: 'create-root <email> <password> [phone]   create the ROOT login for /root (the only way to make one)',
    async run([emailInput, password, phone]) {
      must(emailInput && password, 'usage: create-root <email> <password> [phone]');
      must(String(password).length >= 10, 'A root password should be at least 10 characters');
      const email = emailOf(emailInput);
      const existing = owners.byEmail(email);
      must(!existing || existing.role === 'root', 'That email is already a restaurant owner account. Use a different email for root.');
      const hash = await providers.get('password').hash(password);
      const now = new Date().toISOString();
      if (existing) owners.reviveRoot(existing.id, hash, now);
      else owners.insert({ id: uuid(), phone: phone || `root:${email}`, email, emailVerifiedAt: now, passwordHash: hash, role: 'root', now });
      console.log(`Root account ready for ${email}. Open https://<your-site>/root to log in (a code is emailed to this address at every login).`);
    },
  },
  'list-roots': {
    usage: 'list-roots',
    run() { console.table(owners.listRoots()); },
  },
  'remove-root': {
    usage: 'remove-root <email>',
    run([emailInput]) {
      must(emailInput, 'usage: remove-root <email>');
      must(owners.removeRoot(emailOf(emailInput)), 'No root account with that email');
      console.log('Removed.');
    },
  },
};
