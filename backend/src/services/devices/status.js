'use strict';
/** "What should this browser show first?" */
const cfg = require('../../config/env');
const ctx = require('../../db/context');
const settings = require('../../repositories/catalog/settings.repo');
const deviceService = require('./devices');
const access = require('../restaurants/access');

function deviceStatus(deviceCookie) {
  const base = { registration_open: cfg.ALLOW_REGISTRATION };
  const device = deviceService.find(deviceCookie);
  if (!device) return { linked: false, ...base };

  const info = access.accessInfo(device.restaurant_id);
  if (!info || !info.state.allowed) return { linked: false, suspended: true, ...base };
  const r = info.row;
  // Plan ended (read-only): the app shows a full-screen notice with these details.
  const ended = info.state.readOnly ? { plan_ended: { ended_at: info.state.endedAt, contact: cfg.SUPPORT_CONTACT } } : {};
  // Plan ended but still inside the grace days: everything works, the app shows a bar saying when read-only starts.
  const grace = info.state.grace ? { plan_grace: { ended_at: info.state.grace.endedAt, read_only_at: info.state.grace.readOnlyAt, contact: cfg.SUPPORT_CONTACT } } : {};
  // Joined with a pairing code and not yet made an account: the app shows "choose your name and PIN".
  const setup = device.setup_until && Date.parse(device.setup_until) > Date.now() ? { needs_setup: true } : {};

  return ctx.run({ restaurantId: r.id }, () => ({
    linked: true,
    restaurant: {
      name: settings.get('restaurant_name') || r.name,
      brand_color: settings.get('brand_color'),
      logo_url: settings.get('logo_url'),
    },
    device: { id: device.id, name: device.name, role_lock: device.role_lock },
    ...ended,
    ...grace,
    ...setup,
    ...base,
  }));
}

module.exports = { deviceStatus };
