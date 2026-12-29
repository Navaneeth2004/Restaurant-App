'use strict';
/** /api/helper: the print helper (a device paired with a code made for it) takes the waiting kitchen tickets, prints them and says so. */
const express = require('express');
const access = require('../middleware/access');
const ctx = require('../db/context');
const { handle, fail } = require('../lib/http');
const helper = require('../services/print/helper');
const billJobs = require('../services/print/bill-jobs');
const installer = require('../services/print/installer');
const billSample = require('../services/print/bill-sample');
const feature = require('../middleware/feature');

const router = express.Router();

/** Only a device that was paired as a print helper may use these routes (a waiter's phone may not). */
const onlyHelper = (req, res, next) => {
  const { device } = ctx.get();
  if (!device || device.role_lock !== 'printer') return res.status(403).json({ error: 'This device is not a print helper.', code: 'forbidden' });
  return next();
};
const alive = (req, res, next) => { const { restaurantId, device } = ctx.get(); helper.seenNow(restaurantId, device.id, helper.parseServes(req.query.serves)); next(); };
// the helper works only while the restaurant's plan includes it: switching the feature off (or an ended subscription) stops every helper
const guard = [access.device, onlyHelper, feature.of('print.helper'), alive];

router.get('/config', ...guard, handle((req, res) => res.json(helper.config(ctx.get().restaurant))));
router.get('/jobs', ...guard, handle((req, res) => res.json({ waiting: helper.waiting(helper.parseServes(req.query.serves)) })));
// the helper's window asks for the bill it is about to print (the app's bill page draws it)
router.get('/jobs/:id/bill', ...guard, handle((req, res) => res.json(billSample.isSampleId(req.params.id) ? billSample.payload(req.params.id) : billJobs.payloadFor(Number(req.params.id)))));
// a made-up bill for the Test print of the bill printer (?paper=58mm or 80mm)
router.get('/sample-bill', ...guard, handle((req, res) => res.json(billSample.job(req.query.paper))));
// is there a newer helper? (the helper offers to install it)
router.get('/update', ...guard, handle((req, res) => {
  const l = installer.latest();
  const mine = String(req.query.version || '0');
  res.json(l && installer.compare(l.version, mine) > 0 ? { available: true, version: l.version, bytes: l.bytes } : { available: false });
}));
router.get('/update/file', ...guard, handle((req, res) => {
  const l = installer.latest();
  if (!l) fail(404, 'No installer on the server.');
  res.download(l.path, l.file);
}));
router.get('/sample', ...guard, handle((req, res) => res.json(helper.sample())));
router.post('/jobs/:id/claim', ...guard, handle((req, res) => res.json(helper.claim(Number(req.params.id)))));
router.post('/jobs/:id/printed', ...guard, handle((req, res) => { helper.report(Number(req.params.id), true); res.json({ success: true }); }));
router.post('/jobs/:id/failed', ...guard, handle((req, res) => {
  if (!Number.isInteger(Number(req.params.id))) fail(400, 'Bad ticket id');
  helper.report(Number(req.params.id), false, (req.body || {}).error);
  res.json({ success: true });
}));

module.exports = router;
