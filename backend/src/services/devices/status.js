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

  return ctx.run({ restaurantId: r.id }, () => ({
    linked: true,
    restaurant: {
      name: settings.get('restaurant_name') || r.name,
      brand_color: settings.get('brand_color'),
      logo_url: settings.get('logo_url'),
    },
    device: { id: device.id, name: device.name, role_lock: device.role_lock },
    ...ended,
    ...base,
  }));
}

module.exports = { deviceStatus };
