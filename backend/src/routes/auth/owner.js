'use strict';
/** Owner sign-up, email verification, login and password reset (sign-up and login link THIS device to a restaurant). */
const express = require('express');
const access = require('../../middleware/access');
const { handle } = require('../../lib/http');
const { ipKey } = require('../../lib/ip');
const ownerAuth = require('../../services/auth/owner-auth');
const recovery = require('../../services/auth/owner-recovery');
const { linkAndSetCookie, ipLimit, registerLimit, globalRegisterLimit } = require('./helpers');

const router = express.Router();
const ok = (res) => res.json({ success: true });

router.post('/owner/register', access.public, ipLimit, registerLimit, globalRegisterLimit, handle(async (req, res) => {
  const created = await ownerAuth.register(req.body || {});
  res.locals.audit = { restaurant: { id: created.id, name: created.name } };
  res.status(201).json({ needs_verification: true, email: created.email });
}));

router.post('/owner/verify', access.public, ipLimit, handle(async (req, res) => {
  const out = await ownerAuth.verifySignup(req.body || {});
  linkAndSetCookie(req, res, { restaurantId: out.restaurant.id, name: (req.body || {}).device_name, via: 'register' });
  res.locals.audit = { restaurant: out.restaurant };
  res.json({ linked: true, restaurant: out.restaurant });
}));

router.post('/owner/resend', access.public, ipLimit, handle(async (req, res) => { await ownerAuth.resendSignup(req.body || {}); ok(res); }));

router.post('/owner/login', access.public, ipLimit, handle(async (req, res) => {
  const out = await ownerAuth.login(req.body || {}, ipKey(req.ip));
  if (out.needsVerification) return res.json({ needs_verification: true, email: out.email });
  if (out.choices) return res.json({ needs_restaurant: true, restaurants: out.choices });
  linkAndSetCookie(req, res, { restaurantId: out.restaurant.id, name: (req.body || {}).device_name, via: 'owner_login' });
  res.locals.audit = { restaurant: out.restaurant };
  return res.json({ linked: true, restaurant: out.restaurant });
}));

router.post('/owner/forgot', access.public, ipLimit, handle(async (req, res) => { await recovery.forgot(req.body || {}); ok(res); }));
router.post('/owner/reset', access.public, ipLimit, handle(async (req, res) => { await recovery.reset(req.body || {}); ok(res); }));

module.exports = router;
