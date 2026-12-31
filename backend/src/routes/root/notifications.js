'use strict';
/** Root console: write updates, messages and polls for restaurants, and see who read and voted. */
const express = require('express');
const access = require('../../middleware/access');
const { handle } = require('../../lib/http');
const compose = require('../../services/notifications/compose');
const sender = require('../../services/notifications/sender');
const results = require('../../services/notifications/results');
const audit = require('../../services/root/audit');
const { actorOf } = require('./helpers');

const router = express.Router();
const idOf = (req) => Number(req.params.id);

router.get('/notifications', access.root, (req, res) => res.json(results.list()));

router.get('/company-name', access.root, (req, res) => res.json({ name: sender.name() }));

router.put('/company-name', access.root, handle((req, res) => {
  const name = sender.setName((req.body || {}).name);
  audit.record(actorOf(req), 'company_name.set', 'platform', { name });
  res.json({ name });
}));

router.post('/notifications', access.root, handle((req, res) => {
  const created = compose.create(req.body || {});
  audit.record(actorOf(req), 'notification.create', String(created.id), { kind: created.kind, title: created.title, audience: created.audience });
  res.status(201).json(created);
}));

router.get('/notifications/:id', access.root, handle((req, res) => res.json(results.detail(idOf(req)))));

router.post('/notifications/:id/close-poll', access.root, handle((req, res) => {
  const out = results.closePoll(idOf(req));
  audit.record(actorOf(req), 'notification.close_poll', String(idOf(req)));
  res.json(out);
}));

module.exports = router;
