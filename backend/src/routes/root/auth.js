'use strict';
/** Root console login (email + password, then the emailed code) and logout. The session cookie is only sent to /api/root, is SameSite=Strict and ends when the browser closes. */
const express = require('express');
const cfg = require('../../config/env');
const access = require('../../middleware/access');
const { handle, clientMeta } = require('../../lib/http');
const { ipKey } = require('../../lib/ip');
const { ROOT_COOKIE } = require('../../lib/cookies');
const rootAuth = require('../../services/root/auth');
const rootSessions = require('../../services/root/sessions');
const audit = require('../../services/root/audit');
const { consoleConfig } = require('../../services/root/overview');
const { actorOf } = require('./helpers');

const router = express.Router();

router.post('/login', access.public, handle(async (req, res) => {
  const owner = await rootAuth.login(req.body || {}, ipKey(req.ip));
  await rootAuth.sendCode(owner);
  res.json({ needs_code: true, email: owner.email });
}));

router.post('/login/verify', access.public, handle(async (req, res) => {
  const tab = req.headers['x-root-tab'];
  rootSessions.requireTab(tab);
  const owner = await rootAuth.verifyCode(req.body || {}, ipKey(req.ip));
  const { token } = rootSessions.create(owner, clientMeta(req), tab);
  res.cookie(ROOT_COOKIE, token, { httpOnly: true, secure: cfg.COOKIE_SECURE, sameSite: 'strict', path: '/api/root' });
  audit.record({ ip: req.ip, owner: { id: owner.id, phone: owner.phone, email: owner.email } }, 'root.login');
  res.json({ email: owner.email });
}));

router.post('/logout', access.root, (req, res) => {
  audit.record(actorOf(req), 'root.logout');
  rootSessions.destroy(req.cookies[ROOT_COOKIE]);
  res.clearCookie(ROOT_COOKIE, { path: '/api/root' });
  res.json({ success: true });
});

// open on purpose (see middleware/gate/root-gate.js): "who is signed in?", with null for nobody
router.get('/me', access.public, (req, res) => res.json({ email: req.root ? req.root.owner.email : null }));
router.get('/config', access.root, (req, res) => res.json(consoleConfig()));

module.exports = router;
