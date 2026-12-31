'use strict';
/** Barrier 1: the browser must carry a "pos_device" cookie issued after owner login or pairing. */
const ctx = require('../../db/context');
const { DEVICE_COOKIE } = require('../../lib/cookies');
const { clientMeta } = require('../../lib/http');
const devices = require('../../services/devices/devices');
const access = require('../../services/restaurants/access');
const readOnly = require('../../services/restaurants/read-only');
const attachStaff = require('./staff-context');

const HEARTBEAT = '/staff/session/validate';

function blockedMessage(state) {
  if (state.closed) return 'This restaurant account was closed. Please contact support to reopen it.';
  if (state.reason && state.reason !== 'suspended') return `This account is suspended: ${state.reason}`;
  return 'This restaurant account is not active. Please contact support.';
}

module.exports = (req, res, next) => {
  const device = devices.find(req.cookies[DEVICE_COOKIE]);
  if (!device) return res.status(401).json({ error: 'This device is not linked to a restaurant.', code: 'device_required' });

  const info = access.accessInfo(device.restaurant_id);
  if (!info || !info.state.allowed) {
    const state = info ? info.state : {};
    return res.status(403).json({ error: blockedMessage(state), code: 'restaurant_suspended', reason: state.reason || 'suspended' });
  }
  devices.touch(device, clientMeta(req));
  const locked = info.state.readOnly && !readOnly.allows(req.method, req.path);
  const afterLock = locked && readOnly.allowsQueued(req.method, req.path, req.get('x-queued-at'), info.state.lockedAt);
  if (locked && !afterLock) return res.status(403).json({ error: readOnly.MESSAGE, code: 'subscription_ended' });

  const store = { restaurantId: info.row.id, restaurant: info.row, device, staff: null, afterLock };
  req.restaurantId = info.row.id;       // plain copy for code that runs outside the async context (e.g. multer)
  req._ctx = store;
  return ctx.run(store, () => { attachStaff(store, req.cookies, req.path !== HEARTBEAT); next(); });
};
