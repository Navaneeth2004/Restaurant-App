'use strict';
/** Root console: bill styles (the looks restaurants can pick) and who gets them free. */
const express = require('express');
const access = require('../../middleware/access');
const { handle } = require('../../lib/http');
const styles = require('../../services/billstyles/styles');
const audit = require('../../services/root/audit');
const { actorOf } = require('./helpers');

const router = express.Router();

router.get('/bill-styles', access.root, (req, res) => res.json(styles.list()));

router.post('/bill-styles', access.root, handle((req, res) => {
  const created = styles.create(req.body || {});
  audit.record(actorOf(req), 'billstyle.create', created.slug, { name: created.name, price: created.price });
  res.status(201).json(created);
}));

router.put('/bill-styles/:slug', access.root, handle((req, res) => {
  const updated = styles.update(req.params.slug, req.body || {});
  audit.record(actorOf(req), 'billstyle.update', updated.slug, { name: updated.name, price: updated.price, published: updated.published });
  res.json(updated);
}));

router.delete('/bill-styles/:slug', access.root, handle((req, res) => {
  styles.remove(req.params.slug);
  audit.record(actorOf(req), 'billstyle.delete', req.params.slug);
  res.json({ success: true });
}));

// `_all` = rules that apply to every style (for example "everything is free on Premium")
router.put('/bill-styles/:slug/rules', access.root, handle((req, res) => {
  const out = styles.setRules(req.params.slug, (req.body || {}).rules);
  audit.record(actorOf(req), 'billstyle.rules', req.params.slug, { rules: ((req.body || {}).rules || []).length });
  res.json(out);
}));

module.exports = router;
