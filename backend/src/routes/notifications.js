'use strict';
/** /api/notifications — what the developer sent to this restaurant. Any staff may read; only an admin may vote. */
const express = require('express');
const access = require('../middleware/access');
const feature = require('../middleware/feature');
const ctx = require('../db/context');
const { handle } = require('../lib/http');
const inbox = require('../services/notifications/inbox');

const router = express.Router();
const on = feature.of('notifications');

router.get('/', access.any, on, (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(inbox.list(ctx.get().restaurant));
});

router.post('/read', access.any, on, handle((req, res) => {
  inbox.markRead(ctx.get().restaurant, req.body || {});
  res.json({ success: true });
}));

router.post('/:id/vote', access.admin, on, handle((req, res) => {
  const { restaurant, staff } = ctx.get();
  res.json(inbox.vote(restaurant, Number(req.params.id), (req.body || {}).option, staff.name));
}));

module.exports = router;
