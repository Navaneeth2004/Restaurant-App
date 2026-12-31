'use strict';
/**
 * Leak Guard: the owner picks which bill events matter (and from what amount); when one happens the owner's devices get an alert at
 * once (on screen, and as a phone alert when the app is closed) and an email follows when no phone alert got through. It only tells the owner, it never blocks anything. Alerts about the same restaurant are mailed together
 * (one email a minute at most) so a busy hour does not flood the inbox.
 */
const bus = require('../../realtime/bus');
const rooms = require('../../realtime/rooms');
const ctx = require('../../db/context');
const settings = require('../../repositories/catalog/settings.repo');
const staff = require('../../repositories/staff/staff.repo');
const restaurants = require('../../repositories/central/restaurants.repo');
const owners = require('../../repositories/central/owners.repo');
const mailer = require('../mail/mailer');
const push = require('../push/push');
const rules = require('../catalog/leak-settings');
const { round2 } = require('../../lib/money');

const MAIL_DELAY_MS = 60000;
const pending = new Map();           // restaurant id -> { to, name, lines: [] }

const who = (x) => x.by || 'Someone';
const money = (n, sym) => `${sym}${round2(n).toFixed(2)}`;

/** The one-line alert for this event, or null when the owner did not ask for it. */
function describe(kind, order, x, S, sym) {
  const d = x.detail || {};
  const table = x.tableLabel || order.table_id;
  const approved = x.approvedBy ? `, approved by ${x.approvedBy}` : '';
  switch (kind) {
    case 'cancel_after_print': return S.cancel ? `${who(x)} cancelled ${money(d.value || 0, sym)} of food after the bill was printed (${table}${approved})` : null;
    case 'cancel': return S.cancel && x.approvedBy ? `${who(x)} cancelled ${money(d.value || 0, sym)} of food that was already ${d.why === 'ready' ? 'cooked' : 'served'} (${table}${approved})` : null;
    case 'discount': return S.discount !== null && Number(d.amount) >= S.discount && d.amount ? `${who(x)} gave a discount of ${money(d.amount, sym)} (${table}${approved})` : null;
    case 'complimentary': return S.comp && !d.removed ? `${who(x)} made a bill free, worth ${money(d.value || 0, sym)} (${table}${approved})` : null;
    case 'short_paid': return S.short !== null && round2((d.total || 0) - (d.paid || 0)) >= S.short ? `${who(x)} closed a bill ${money(d.total - d.paid, sym)} short: bill ${money(d.total, sym)}, paid ${money(d.paid, sym)} (${table})` : null;
    case 'delete': return S.delete ? `${who(x)} deleted a bill of ${money(d.bill_total || 0, sym)} (${table}${x.reason ? `: ${x.reason}` : ''})` : null;
    case 'credit_note': return S.credit ? `${who(x)} refunded ${money(d.total || 0, sym)} with a credit note (${table}${approved})` : null;
    case 'edit': return S.edit ? `${who(x)} changed how a closed bill was paid (${table})` : null;
    case 'late_entry': return S.late ? `${who(x)} added a missed bill of ${money(d.total || 0, sym)} (${table}${x.reason ? `: ${x.reason}` : ''})` : null;
    default: return null;
  }
}

function adminIds() { return staff.list().filter(s => s.role === 'admin' && s.active).map(s => s.id); }

function queueEmail(rid, line) {
  const S = rules.read();
  if (!S.email) return;
  const r = restaurants.byId(rid);
  const owner = r ? owners.byId(r.owner_id) : null;
  const to = settings.get('report_email_to') || (owner && owner.email);
  if (!to) return;
  const entry = pending.get(rid) || { to, name: (r && r.name) || 'Your restaurant', lines: [] };
  entry.lines.push(line);
  if (!pending.has(rid)) {
    pending.set(rid, entry);
    const timer = setTimeout(() => flush(rid), MAIL_DELAY_MS);
    if (timer.unref) timer.unref();
  }
}

function flush(rid) {
  const e = pending.get(rid);
  pending.delete(rid);
  if (!e) return;
  const subject = `Leak Guard: ${e.lines.length === 1 ? e.lines[0].slice(0, 70) : `${e.lines.length} things need a look`} (${e.name})`;
  mailer.send({ to: e.to, subject, text: `${e.lines.map(l => `- ${l}`).join('\n')}\n\nSee Reports > Control for every approval and who gave it. You chose these alerts in Admin > Restaurant > Leak Guard.` })
    .catch(err => console.error('[Leak Guard] email failed:', err.message));
}

/**
 * Tells the owner. Never throws: an alert problem must not stop a sale. A phone alert (web push) goes to every admin browser that allowed it;
 * the email is the fallback and is only sent when no phone alert was delivered.
 */
function alert(text, kind) {
  try {
    const rid = ctx.restaurantId();
    const io = bus.getIo();
    const admins = adminIds();
    if (io) for (const id of admins) io.to(rooms.staffMember(rid, id)).emit('leak_alert', { kind, text, at: new Date().toISOString() });
    push.notify(admins, { title: 'Leak Guard', body: text, kind })
      .catch(() => false)
      .then(delivered => { if (!delivered) queueEmail(rid, text); });
  } catch (e) { console.error('[Leak Guard]', e.message); }
}

/** Called after a bill event was saved. @param x what billEvents.record was given, plus tableLabel */
function check(kind, order, x) {
  try {
    const S = rules.read();
    if (!S.on) return;
    const text = describe(kind, order, x, S, settings.get('currency_symbol') || '₹');
    if (text) alert(text, kind);
  } catch (e) { console.error('[Leak Guard]', e.message); }
}

/** Called when a cash shift is closed: a count that does not match the drawer. */
function checkShift(shift) {
  try {
    const S = rules.read();
    if (!S.on || S.shiftDiff === null || Math.abs(shift.difference) < S.shiftDiff || Math.abs(shift.difference) < 0.005) return;
    const sym = settings.get('currency_symbol') || '₹';
    alert(`The cash drawer is ${money(Math.abs(shift.difference), sym)} ${shift.difference < 0 ? 'short' : 'over'}: ${money(shift.expected, sym)} expected, ${money(shift.counted, sym)} counted (closed by ${shift.by})`, 'shift');
  } catch (e) { console.error('[Leak Guard]', e.message); }
}

module.exports = { check, checkShift, flush };
