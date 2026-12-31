'use strict';
/**
 * Web push for Leak Guard: an admin's phone or browser is alerted even when the app is closed. The browser asks the admin first;
 * the server keeps one subscription per browser. It works only where the browser allows push (https, or localhost) and the server
 * can reach the browser's push service (internet). If nothing could be delivered the caller falls back to email.
 */
const webpush = require('web-push');
const repo = require('../../repositories/staff/push.repo');
const keys = require('./keys');
const { fail } = require('../../lib/http');

const GONE = [404, 410];
/** Replaced in tests so nothing leaves the machine. (subscription, payload) -> Promise */
let sender = (sub, payload) => {
  const k = keys.load();
  return webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload,
    { vapidDetails: { subject: keys.subject(), publicKey: k.publicKey, privateKey: k.privateKey }, TTL: 3600 });
};
const setSender = (fn) => { sender = fn; };

const publicKey = () => keys.load().publicKey;

function subscribe(staffId, body) {
  const sub = body && body.subscription;
  const k = sub && sub.keys;
  if (!sub || typeof sub.endpoint !== 'string' || !/^https:\/\//.test(sub.endpoint) || !k || !k.p256dh || !k.auth) fail(400, 'That alert subscription is not valid.');
  repo.put({ endpoint: sub.endpoint, staffId, p256dh: String(k.p256dh), auth: String(k.auth), at: new Date().toISOString() });
  return { subscribed: true };
}

function unsubscribe(body) {
  if (body && typeof body.endpoint === 'string') repo.remove(body.endpoint);
  return { subscribed: false };
}

const mine = (staffId) => ({ subscribed: repo.countOf(staffId) > 0 });

/** Sends to every browser of these admins. Resolves true when at least one push service accepted it. Never throws. */
async function notify(staffIds, { title, body, kind }) {
  const payload = JSON.stringify({ title, body, kind, tag: `leak-${kind || 'alert'}` });
  const subs = staffIds.flatMap(id => repo.ofStaff(id));
  const results = await Promise.all(subs.map(async (s) => {
    try { await sender(s, payload); return true; } catch (e) {
      if (GONE.includes(e && e.statusCode)) repo.remove(s.endpoint);
      else console.error('[Push]', (e && e.message) || e);
      return false;
    }
  }));
  return results.some(Boolean);
}

module.exports = { publicKey, subscribe, unsubscribe, mine, notify, setSender };
