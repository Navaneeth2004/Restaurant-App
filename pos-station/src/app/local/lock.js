'use strict';
/** The lock on the risky buttons (stop, restore, reset the password, change settings, quit). An admin PIN of the restaurant opens it for a few minutes. */
const ctx = require('../ctx');

const OPEN_MS = 5 * 60 * 1000;
const TRIES = 5;
const WAIT_MS = 5 * 60 * 1000;
const state = { until: 0, fails: 0, lockedUntil: 0 };

/** Before the first restaurant exists there is no PIN to ask for. */
const needed = () => !!(ctx.station && ctx.station.cache.restaurants && ctx.station.cache.restaurants.length);
const isOpen = () => !needed() || Date.now() < state.until;
const open = () => { state.until = Date.now() + OPEN_MS; state.fails = 0; };

/** Used by every locked action: the window answers LOCKED by asking for the PIN, then tries again. */
function ensure() { if (!isOpen()) throw new Error('LOCKED'); }

async function unlock(pin) {
  const wait = state.lockedUntil - Date.now();
  if (wait > 0) throw new Error(`Too many wrong PINs. Try again in ${Math.ceil(wait / 60000)} minute(s).`);
  const answer = await ctx.station.admin(['verify-admin-pin', '--stdin'], { input: JSON.stringify({ pin: String(pin || '') }) });
  if (answer.ok) { open(); return; }
  state.fails += 1;
  if (state.fails >= TRIES) { state.fails = 0; state.lockedUntil = Date.now() + WAIT_MS; throw new Error('Too many wrong PINs. Try again in 5 minutes.'); }
  throw new Error(`That PIN is not right. ${TRIES - state.fails} ${TRIES - state.fails === 1 ? 'try' : 'tries'} left.`);
}

module.exports = { ensure, isOpen, unlock, open };
