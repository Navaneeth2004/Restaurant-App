'use strict';
/** Editing a finished bill needs the admin PIN (same rule as deleting a record); the PIN is re-checked here on the server. */
const express = require('express');
const access = require('../../middleware/access');
const feature = require('../../middleware/feature');
const ctx = require('../../db/context');
const { handle, fail } = require('../../lib/http');
const pinGuard = require('../../services/staff/pin-guard');
const { updatePayment } = require('../../services/orders/payment-update');

const router = express.Router();

router.patch('/:id/payment', access.admin, feature.of('orders.payment_edit'), handle(async (req, res) => {
  const body = req.body || {};
  const admin = body.pin ? await pinGuard.adminByPin(`dev:${ctx.get().device.id}`, body.pin) : null;
  if (!admin) fail(403, 'Incorrect admin PIN');
  const { audit, ...result } = updatePayment(req.params.id, body, admin.name);
  res.locals.audit = { detail: audit };      // before/after values go to the audit log, not to the client
  res.json(result);
}));

module.exports = router;
