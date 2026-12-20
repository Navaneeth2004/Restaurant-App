'use strict';
/** A person who joined with a pairing code chooses their own name and PIN: one account per code, within a short time. */
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const devices = require('../../repositories/central/devices.repo');
const pinGuard = require('./pin-guard');
const staffAdmin = require('./staff-admin');

const TOO_LATE = 'This device can no longer create an account. Ask your manager for a new pairing code.';

/** The role is the one the code was locked to (waiter or kitchen); a code for "any staff" makes a waiter. Never an admin. */
async function createOwnAccount(device, { name, pin }) {
  if (!device.setup_until || Date.parse(device.setup_until) < Date.now()) fail(403, TOO_LATE);
  const key = `dev:${device.id}`;
  pinGuard.assertNotLocked(key);
  const clean = clip(name, 40);
  if (!clean) fail(400, 'Enter your name.');
  try { await staffAdmin.addMember({ name: clean, pin, role: device.role_lock || 'waiter' }); }
  catch (e) {
    if (e.status === 409) pinGuard.recordFail(key);      // "this PIN is taken" must not become a way to guess other people's PINs
    throw e;
  }
  devices.clearSetup(device.id);
}

module.exports = { createOwnAccount };
