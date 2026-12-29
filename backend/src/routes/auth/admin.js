'use strict';
/** Admin screens: pairing codes, the list of linked devices, and closing the account. */
const express = require('express');
const access = require('../../middleware/access');
const feature = require('../../middleware/feature');
const ctx = require('../../db/context');
const { blockedBy } = require('../../services/features/resolve');
const { handle, fail } = require('../../lib/http');
const { createCode } = require('../../services/devices/pairing');
const deviceService = require('../../services/devices/devices');
const sessions = require('../../services/staff/sessions');
const { closeAccount, sendCloseCode } = require('../../services/restaurants/close');

const router = express.Router();
const on = feature.of('admin.devices');

router.post('/pairing-code', access.admin, on, handle((req, res) => {
  const { restaurantId, restaurant } = ctx.get();
  // a code for a print helper needs the print helper in the plan
  if ((req.body || {}).role_lock === 'printer') {
    const block = blockedBy(restaurant, ['print.helper']);
    if (block) fail(403, block.message, { code: 'feature_disabled', feature: block.feature });
  }
  const origin = `${req.protocol}://${req.get('host')}`;
  res.json(createCode(restaurantId, (req.body || {}).role_lock, origin));
}));

router.get('/devices', access.admin, on, (req, res) => {
  const { restaurantId, device } = ctx.get();
  res.json(deviceService.listFor(restaurantId, device.id));
});

// Removing THIS device also ends the PIN session open on it, so the person can sign in again on a new link.
router.delete('/devices/:id', access.admin, on, handle((req, res) => {
  const { restaurantId, device, staff } = ctx.get();
  if (!deviceService.revoke(req.params.id, restaurantId)) fail(404, 'Device not found.');
  if (req.params.id === device.id && staff) sessions.end(staff.id);
  res.json({ success: true });
}));

// Step 1 of closing: a code is mailed to the owner's email (one per minute).
router.post('/close-account/code', access.admin, feature.of('admin.restaurant'), handle(async (req, res) => {
  res.json({ success: true, ...(await sendCloseCode(ctx.get().restaurantId)) });
}));

// Needs the owner's password, an admin PIN AND the emailed code. The data is kept; root can reopen the account.
router.post('/close-account', access.admin, feature.of('admin.restaurant'), handle(async (req, res) => {
  const { restaurantId, device } = ctx.get();
  const { password, pin, code } = req.body || {};
  res.json({ success: true, ...(await closeAccount({ restaurantId, deviceId: device.id, password, pin, code })) });
}));

module.exports = router;
