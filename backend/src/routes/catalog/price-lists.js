'use strict';
/** /api/price-lists: the same menu at other prices (AC, non-AC, parcel ...), which table or parcel orders use which. */
const express = require('express');
const access = require('../../middleware/access');
const feature = require('../../middleware/feature');
const { handle } = require('../../lib/http');
const lists = require('../../services/catalog/price-lists');

const router = express.Router();
const manage = feature.of('admin.menu');
const changed = (req) => req.io.emit('menu_updated');

router.get('/', access.admin, manage, (req, res) => res.json(lists.list()));
router.post('/', access.admin, manage, handle((req, res) => res.status(201).json(lists.create(req.body || {}))));
router.put('/parcel', access.admin, manage, handle((req, res) => { const parcel_list = lists.setParcelList((req.body || {}).list_id); changed(req); res.json({ parcel_list }); }));
router.put('/tables/:tableId', access.admin, manage, handle((req, res) => { lists.assignTable(req.params.tableId, (req.body || {}).list_id); changed(req); res.json({ success: true }); }));
router.put('/:id', access.admin, manage, handle((req, res) => res.json(lists.rename(Number(req.params.id), req.body || {}))));
router.delete('/:id', access.admin, manage, handle((req, res) => { lists.remove(Number(req.params.id)); changed(req); res.json({ success: true }); }));
router.get('/:id/prices', access.admin, manage, handle((req, res) => res.json(lists.prices(Number(req.params.id)))));
router.put('/:id/prices', access.admin, manage, handle((req, res) => { const out = lists.setPrices(Number(req.params.id), req.body || {}); changed(req); res.json(out); }));
router.get('/:id/addon-prices', access.admin, manage, handle((req, res) => res.json(lists.addonPrices(Number(req.params.id)))));
router.put('/:id/addon-prices', access.admin, manage, handle((req, res) => { const out = lists.setAddonPrices(Number(req.params.id), req.body || {}); changed(req); res.json(out); }));

module.exports = router;
