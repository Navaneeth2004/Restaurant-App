'use strict';
/** /api/menu — menu items (photos are stored per restaurant). */
const express = require('express');
const access = require('../../middleware/access');
const feature = require('../../middleware/feature');
const { handle } = require('../../lib/http');
const menu = require('../../services/catalog/menu');
const priceLists = require('../../services/catalog/price-lists');
const daily = require('../../services/catalog/daily-prices');
const options = require('../../services/catalog/menu-options');
const counts = require('../../services/inventory/counts');
const { makeUploader } = require('../../services/files/uploader');

const router = express.Router();
const upload = makeUploader('item', 5);
const changed = (req) => req.io.emit('menu_updated');
const manage = feature.of('admin.menu');
/** Without the counts feature the count fields are ignored (the item is saved as before). */
const noCounts = (req) => { if (!counts.enabled() && req.body) { delete req.body.stock_count; delete req.body.stock_start; } };
const read = feature.of('waiter', 'admin.menu', 'admin.categories');

/** `?table_id=T3` gives the prices of the price list that table (or parcel) is on; `?order_type=parcel` alone gives the parcel list's. */
const priced = (req, items) => priceLists.overlay(items, priceLists.listFor(req.query.table_id, req.query.order_type));
router.get('/', access.floor, read, (req, res) => res.json(priced(req, menu.list())));
router.get('/category/:catId', access.floor, read, (req, res) => res.json(priced(req, menu.byCategory(Number(req.params.catId)))));

router.post('/', access.admin, manage, upload.single('image'), handle((req, res) => {
  noCounts(req);
  const item = menu.create(req.restaurantId, req.body || {}, req.file);
  changed(req);
  res.status(201).json(item);
}));
router.post('/start-of-day', access.admin, feature.of('inventory.counts'), handle((req, res) => res.json(counts.startOfDay())));
router.put('/daily-prices', access.admin, manage, handle((req, res) => { daily.setPrices((req.body || {}).prices); changed(req); res.json({ success: true }); }));
router.put('/:id/daily', access.admin, manage, handle((req, res) => { daily.setFlag(Number(req.params.id), (req.body || {}).daily === true); changed(req); res.json({ success: true }); }));
router.patch('/reorder', access.admin, manage, handle((req, res) => {
  const out = menu.reorder((req.body || {}).items);
  changed(req);
  res.json(out);
}));
router.put('/:id', access.admin, manage, upload.single('image'), handle((req, res) => {
  noCounts(req);
  const item = menu.update(req.restaurantId, Number(req.params.id), req.body || {}, req.file);
  changed(req);
  res.json(item);
}));
router.get('/addon-groups', access.admin, manage, (req, res) => res.json(options.listGroups()));
router.post('/addon-groups', access.admin, manage, handle((req, res) => {
  const group = options.saveGroup(null, req.body || {});
  changed(req);
  res.status(201).json(group);
}));
router.put('/addon-groups/:gid', access.admin, manage, handle((req, res) => {
  const group = options.saveGroup(Number(req.params.gid), req.body || {});
  changed(req);
  res.json(group);
}));
router.delete('/addon-groups/:gid', access.admin, manage, handle((req, res) => {
  const out = options.removeGroup(Number(req.params.gid));
  changed(req);
  res.json(out);
}));
router.put('/:id/variants', access.admin, manage, handle((req, res) => {
  const variants = options.saveVariants(Number(req.params.id), (req.body || {}).variants);
  changed(req);
  res.json({ variants });
}));
router.put('/:id/addon-groups', access.admin, manage, handle((req, res) => {
  const out = options.linkGroups(Number(req.params.id), (req.body || {}).group_ids);
  changed(req);
  res.json(out);
}));
router.delete('/:id', access.admin, manage, handle((req, res) => {
  const out = menu.remove(req.restaurantId, Number(req.params.id));
  changed(req);
  res.json(out);
}));

module.exports = router;
