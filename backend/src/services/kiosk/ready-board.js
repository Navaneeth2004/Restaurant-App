'use strict';
/**
 * The order-ready screen: a TV facing the customers lists parcel token numbers as "Preparing" or "Ready". It shows nothing but the tokens.
 * The page is public, so it is opened with its own secret link (a token like the table QR codes); a new link makes the old one stop working.
 */
const { fail } = require('../../lib/http');
const { newKioskToken } = require('../../lib/ids');
const settings = require('../../repositories/catalog/settings.repo');
const orders = require('../../repositories/orders/orders.repo');

const KEY = 'ready_screen_token';
const READY_SHOWN_MS = 10 * 60000;

/** The screen's secret link token, made when first asked for; `renew` replaces it. */
function tokenFor(rid, renew = false) {
  const current = settings.get(KEY);
  if (current && !renew) return current;
  const token = newKioskToken(rid);
  settings.set(KEY, token);
  return token;
}

/** @returns { restaurant_name, preparing: [token], ready: [token] } token = the parcel number such as "P4" */
function board(token) {
  const mine = settings.get(KEY);
  if (!token || !mine || token !== mine) fail(404, 'Invalid or expired link');
  const rows = orders.parcelBoard(new Date(Date.now() - READY_SHOWN_MS).toISOString());
  const ready = rows.filter(r => r.status === 'delivered' || (r.status === 'closed' && !r.kitchen_pending)).map(r => r.table_id);
  const preparing = rows.filter(r => !ready.includes(r.table_id) && (r.status === 'active' || r.kitchen_pending)).map(r => r.table_id);
  return { restaurant_name: settings.get('restaurant_name') || 'Restaurant', preparing: [...new Set(preparing)], ready: [...new Set(ready)] };
}

module.exports = { tokenFor, board };
