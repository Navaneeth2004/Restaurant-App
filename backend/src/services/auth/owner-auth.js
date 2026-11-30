'use strict';
/** Barrier 1: the owner proves who they are (email + password; a new account also proves the email with a mailed code) so a device can be linked. */
const bcrypt = require('bcryptjs');
const cfg = require('../../config/env');
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const { normalizeEmail } = require('../../lib/email');
const { phoneVariants } = require('../../lib/phone');
const { pinProblem } = require('../../lib/pin-rules');
const { uuid } = require('../../lib/crypto');
const { failTracker } = require('../../lib/fail-tracker');
const owners = require('../../repositories/central/owners.repo');
const restaurants = require('../../repositories/central/restaurants.repo');
const providers = require('./providers');
const otp = require('./otp');
const mailer = require('../mail/mailer');
const limits = require('../restaurants/limits');
const lifecycle = require('../restaurants/lifecycle');
const { createRestaurant } = require('../restaurants/create');

const loginFails = failTracker({ max: 5, windowMs: 15 * 60 * 1000, lockMs: 15 * 60 * 1000 });
const publicRestaurant = (r) => ({ id: r.id, name: r.name });
const SIGNUP_INTRO = 'Welcome! Use this code to verify your email and finish creating your restaurant.';
const sendSignupCode = (email) => otp.sendCode(email, 'signup', SIGNUP_INTRO);

/** The code email could not be sent: take the half-made account back, so the person can simply try again. */
function undoSignup(restaurantId, ownerId) {
  try { lifecycle.deleteRestaurant(restaurantId); owners.removeUnverified(ownerId); }
  catch (_) { /* left for root to clean up */ }
}

/** Self-service sign-up. The restaurant waits (status "pending") until the emailed code is entered. @returns { id, name, email } */
async function register(body = {}) {
  if (!cfg.ALLOW_REGISTRATION) fail(403, 'New sign-ups are closed.');
  mailer.assertReady();
  const email = normalizeEmail(body.email);
  if (!email) fail(400, 'Enter a valid email address.');
  const phones = phoneVariants(body.phone, cfg.DEFAULT_COUNTRY_CODE);
  if (!phones.length) fail(400, 'Enter a valid phone number.');

  const provider = providers.get('password');
  const pwErr = provider.validateNew(body.password);
  if (pwErr) fail(400, pwErr);

  const name = clip(body.restaurant_name, 60);
  const adminName = clip(body.admin_name, 40);
  if (!name) fail(400, 'Enter the restaurant name.');
  if (!adminName) fail(400, 'Enter your name.');
  const pinErr = pinProblem(body.admin_pin);
  if (pinErr) fail(400, pinErr);

  if (owners.byEmail(email)) fail(409, 'An account with this email already exists. Please log in instead.');
  if (owners.byPhones(phones)) fail(409, 'An account with this phone number already exists. Please log in instead.');

  const [passwordHash, adminPinHash] = await Promise.all([provider.hash(body.password), bcrypt.hash(String(body.admin_pin), 10)]);
  const ownerId = uuid();
  const { id } = createRestaurant({ newOwner: { id: ownerId, phone: phones[0], email, passwordHash }, name, adminName, adminPinHash, status: 'pending' });
  try { await sendSignupCode(email); }
  catch (e) { undoSignup(id, ownerId); throw e; }
  return { id, name, email };
}

/** Picks the restaurant a freshly verified or logged-in owner links this device to (null = they must choose). */
function chooseRestaurant(owner, restaurantId) {
  const list = restaurants.activeForOwner(owner.id);
  if (!list.length) fail(403, 'There is no active restaurant on this account.');
  let chosen;
  if (restaurantId) {
    chosen = list.find(r => r.id === restaurantId);
    if (!chosen) fail(404, 'Restaurant not found on this account.');
  } else if (list.length === 1) {
    chosen = list[0];
  } else {
    return { choices: list.map(publicRestaurant) };
  }
  if (limits.deviceLimitReached(chosen.id)) fail(403, limits.LIMIT_MSG, { code: 'plan_limit' });
  return { restaurant: publicRestaurant(chosen) };
}

/** The code from the sign-up email. Opens the owner's restaurant. @returns { restaurant } */
async function verifySignup(body = {}) {
  const email = normalizeEmail(body.email);
  const owner = email ? owners.activeOwnerByEmail(email) : null;
  if (!owner || !otp.check(email, 'signup', body.code)) fail(400, 'That code is not right or has expired.');
  const now = new Date().toISOString();
  owners.markVerified(owner.id, now);
  restaurants.activatePending(owner.id, now);
  return chooseRestaurant(owner, null);
}

/** Sends a new sign-up code. Says nothing about whether the address has an account. */
async function resendSignup(body = {}) {
  mailer.assertReady();
  const email = normalizeEmail(body.email);
  const owner = email ? owners.activeOwnerByEmail(email) : null;
  if (owner && !owner.email_verified_at) await sendSignupCode(email);
}

/**
 * @returns { needsVerification, email } when the email was never verified (a fresh code is sent), { restaurant } when one
 * restaurant was chosen, or { choices } when the owner must pick one.
 */
async function login(body = {}, ip) {
  const method = body.method || 'password';
  const provider = cfg.AUTH_METHODS.includes(method) ? providers.get(method) : null;
  if (!provider) fail(400, 'This login method is not available.');

  const email = normalizeEmail(body.email);
  const failKey = `${ip}|${email || 'x'}`;
  const wait = loginFails.check(failKey);
  if (wait) {
    fail(429, `Too many wrong attempts. Try again in ${Math.max(1, Math.ceil(wait / 60000))} minute(s).`, { code: 'locked', retry_after: Math.ceil(wait / 1000) });
  }

  const owner = email ? owners.activeOwnerByEmail(email) : null;
  if (!(await provider.verify(owner, body))) {
    loginFails.fail(failKey);
    fail(401, 'Incorrect email or password.');
  }
  loginFails.reset(failKey);

  if (!owner.email_verified_at) {
    try { await sendSignupCode(email); } catch (e) { if (e.status !== 429) throw e; }
    return { needsVerification: true, email };
  }
  return chooseRestaurant(owner, body.restaurant_id);
}

module.exports = { register, verifySignup, resendSignup, login, publicRestaurant };
