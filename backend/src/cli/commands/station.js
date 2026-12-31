'use strict';
/**
 * What the POS Station app (the Windows program on a restaurant's own PC) asks of the server. Each command prints ONE line of JSON, so the
 * app can read it; a failure prints a message on stderr and exits with a failing code, like every other command.
 */
const bcrypt = require('bcryptjs');
const cfg = require('../../config/env');
const ctx = require('../../db/context');
const orders = require('../../repositories/orders/orders.repo');
const owners = require('../../repositories/central/owners.repo');
const restaurants = require('../../repositories/central/restaurants.repo');
const providers = require('../../services/auth/providers');
const lifecycle = require('../../services/restaurants/lifecycle');
const nightly = require('../../services/backup/nightly');
const pinGuard = require('../../services/staff/pin-guard');
const staff = require('../../repositories/staff/staff.repo');
const { restoreFromDbFile, restorePhotosFromCopy } = require('../../services/backup/restore');
const { createRestaurant } = require('../../services/restaurants/create');
const { createCode } = require('../../services/devices/pairing');
const { blockedBy } = require('../../services/features/resolve');
const { normalizeEmail } = require('../../lib/email');
const { phoneVariants } = require('../../lib/phone');
const { pinProblem } = require('../../lib/pin-rules');
const { clip } = require('../../lib/input');
const { uuid } = require('../../lib/crypto');
const { must } = require('./helpers');

/** --email x --phone y ... -> { email: 'x', phone: 'y', ... }  (--stdin has no value) */
function parseFlags(args) {
  const out = {};
  for (let i = 0; i < args.length; i += 1) {
    const name = String(args[i]).replace(/^--/, '');
    if (name === 'stdin') out.stdin = true; else { out[name] = args[i + 1]; i += 1; }
  }
  return out;
}

/**
 * A password or PIN given as an argument is visible to every program on the PC (Task Manager, process lists). With --stdin the caller
 * sends them as one line of JSON, e.g. {"password":"...","admin-pin":"..."}, and they are never on a command line.
 */
async function withSecrets(args, input) {
  const a = parseFlags(args);
  if (!a.stdin) return a;
  let text = '';
  for await (const chunk of input) text += chunk;
  let secrets;
  try { secrets = JSON.parse(text); } catch (_) { throw new Error('--stdin needs one line of JSON.'); }
  return { ...a, ...secrets };
}
const say = (data) => console.log(JSON.stringify(data));
const ownerByEmail = (input) => {
  const owner = owners.byEmail(normalizeEmail(input));
  must(owner && owner.role === 'owner', 'There is no owner with that email.');
  return owner;
};

module.exports = {
  'create-owner': {
    usage: 'create-owner --email <e> --phone <p> --restaurant <name> --admin-name <n> (--password <pw> --admin-pin <pin> | --stdin)   (local installs: no email code; --stdin reads {"password","admin-pin"} as JSON)',
    async run(args, input = process.stdin) {
      const a = await withSecrets(args, input);
      const email = normalizeEmail(a.email);
      const phones = phoneVariants(a.phone, cfg.DEFAULT_COUNTRY_CODE);
      must(email, 'Enter a valid email address.');
      must(phones.length, 'Enter a valid phone number.');
      const provider = providers.get('password');
      const problem = provider.validateNew(a.password);
      must(!problem, problem);
      const name = clip(a.restaurant, 60);
      const adminName = clip(a['admin-name'], 40);
      must(name, 'Enter the restaurant name.');
      must(adminName, 'Enter your name.');
      const pinErr = pinProblem(a['admin-pin']);
      must(!pinErr, pinErr);
      must(!owners.byEmail(email), 'An account with this email already exists.');
      must(!owners.byPhones(phones), 'An account with this phone number already exists.');
      const [passwordHash, adminPinHash] = await Promise.all([provider.hash(a.password), bcrypt.hash(String(a['admin-pin']), 10)]);
      const { id } = createRestaurant({ newOwner: { id: uuid(), phone: phones[0], email, verified: true, passwordHash }, name, adminName, adminPinHash });
      say({ id, name, email });
    },
  },
  'reset-owner-password': {
    usage: 'reset-owner-password --email <e> (--password <pw> | --stdin)   (owner forgot the password; same as set-password but by email; --stdin reads {"password"} as JSON)',
    async run(args, input = process.stdin) {
      const a = await withSecrets(args, input);
      must(a.email && a.password, 'usage: reset-owner-password --email <e> (--password <pw> | --stdin)');
      await lifecycle.setOwnerPassword(ownerByEmail(a.email).id, a.password);
      say({ done: true });
    },
  },
  'verify-admin-pin': {
    usage: 'verify-admin-pin --stdin              is this the PIN of an admin of any restaurant here? (reads {"pin"} as JSON; prints {ok})',
    async run(args, input = process.stdin) {
      const a = await withSecrets(args, input);
      must(a.pin, 'usage: verify-admin-pin --stdin');
      for (const { id } of restaurants.idsAndFiles()) {
        for (const admin of ctx.run({ restaurantId: id }, () => staff.activeAdminsWithPin())) {
          if (await pinGuard.verifyPin(a.pin, admin.pin)) return say({ ok: true });
        }
      }
      return say({ ok: false });
    },
  },
  'helper-code': {
    usage: 'helper-code <restaurantId>             a 6-digit code for a print helper (needs the print helper in the plan)',
    run([id]) {
      must(id, 'restaurantId required');
      const restaurant = lifecycle.requireRestaurant(id);
      const block = blockedBy(restaurant, ['print.helper']);
      must(!block, block && block.message);
      say(createCode(id, 'printer', cfg.PUBLIC_URL));
    },
  },
  'station-status': {
    usage: 'station-status                         restaurants and when each last received an order',
    run() {
      say({
        restaurants: restaurants.idsAndFiles().map(({ id }) => ({
          id, name: restaurants.byId(id).name, last_order_at: ctx.run({ restaurantId: id }, () => orders.lastOrderAt()),
        })),
      });
    },
  },
  'restore-copy': {
    usage: 'restore-copy <restaurantId> <copyName>   put one restaurant back from a server copy (stop the server first; a fresh copy is taken before)',
    async run([id, name]) {
      must(id && name, 'usage: restore-copy <restaurantId> <copyName>');
      lifecycle.requireRestaurant(id);
      const file = nightly.copyFile(id, name);
      must(file, 'That copy does not hold this restaurant.');
      await nightly.runBackup(cfg.BACKUP_DIR, 0);   // keep = 0: taking this copy must never delete the one being restored
      restoreFromDbFile(id, file);
      say({ restored: name, images_restored: restorePhotosFromCopy(id) });
    },
  },
};
