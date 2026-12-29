'use strict';
/** /api/kitchens — the kitchens of a restaurant. The admin sets them up; the kitchen screen and the menu form read them. */
const express = require('express');
const access = require('../../middleware/access');
const feature = require('../../middleware/feature');
const { handle } = require('../../lib/http');
const adminLock = require('../../middleware/admin-lock');
const kitchens = require('../../services/catalog/kitchens');
const rules = require('../../services/print/rules');

const router = express.Router();
const changed = (req) => req.io.emit('kitchens_updated');
const manage = feature.of('admin.kitchens');

router.get('/', access.any, feature.of('kitchen', 'admin.kitchens', 'admin.menu'), (req, res) => res.json(kitchens.list()));

router.post('/', access.admin, manage, handle((req, res) => {
  const kitchen = kitchens.create((req.body || {}).name);
  changed(req);
  res.status(201).json(kitchen);
}));
router.put('/:id', access.admin, manage, handle((req, res) => {
  const kitchen = kitchens.rename(Number(req.params.id), (req.body || {}).name);
  changed(req);
  res.json(kitchen);
}));
// does this kitchen use printed tickets (KOT)? Chosen with the kitchen output setting.
router.patch('/:id/kot', access.admin, feature.of('admin.restaurant'), adminLock.guard, handle((req, res) => {
  rules.setKitchenKot(Number(req.params.id), (req.body || {}).enabled === true);
  changed(req);
  res.json({ success: true });
}));
router.patch('/:id/main', access.admin, manage, handle((req, res) => {
  const list = kitchens.makeMain(Number(req.params.id));
  changed(req);
  res.json(list);
}));
router.delete('/:id', access.admin, manage, handle((req, res) => {
  const out = kitchens.remove(Number(req.params.id));
  changed(req);
  res.json(out);
}));

module.exports = router;
