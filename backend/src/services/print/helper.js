'use strict';
/**
 * The print helper: a small program on the computer next to the printers. It takes every waiting ticket (all kitchens), prints it
 * and says so. This file is what it asks the server: its settings, the waiting tickets (with the ticket drawn as a page), and which
 * helpers are on line right now (so a kitchen screen does not also print the same tickets).
 */
const bus = require('../../realtime/bus');
const ctx = require('../../db/context');
const jobs = require('./jobs');
const jobsRepo = require('../../repositories/orders/print-jobs.repo');
const settings = require('../../repositories/catalog/settings.repo');
const kitchens = require('../../repositories/catalog/kitchens.repo');
const { ticketHtml } = require('./ticket-html');

const ONLINE_MS = 20000;
const seen = new Map(); // restaurantId -> { at, devices: Map(deviceId -> at) }

const NONE = 'none'; // the kitchen id of a ticket made while there is one kitchen or none
const BILL = 'bill'; // the serve key of the bill printer
const kitchenKey = (kitchenId) => (kitchenId === null || kitchenId === undefined ? NONE : String(kitchenId));
const jobKey = (row) => (row.kind === 'bill' ? BILL : kitchenKey(row.kitchen_id));

/** "none,3,4" -> Set of kitchen keys; nothing given means "every kitchen". */
const parseServes = (text) => (text ? new Set(String(text).split(',').map(s => s.trim()).filter(Boolean)) : null);

/** A helper just asked for work: it is on line, serving these kitchens (null = all). */
function seenNow(restaurantId, deviceId, serves = null) {
  const entry = seen.get(restaurantId) || { devices: new Map() };
  entry.devices.set(deviceId, { at: Date.now(), serves });
  seen.set(restaurantId, entry);
}

/**
 * How many helpers of this restaurant asked for work in the last 20 seconds.
 * With a kitchen id (or null for "the only kitchen"): only those that print for that kitchen.
 */
function onlineCount(restaurantId, kitchenId, now = Date.now()) {
  const entry = seen.get(restaurantId);
  if (!entry) return 0;
  let n = 0;
  for (const [id, h] of entry.devices) {
    if (now - h.at > ONLINE_MS) { entry.devices.delete(id); continue; }
    if (kitchenId === undefined || !h.serves || h.serves.has(kitchenKey(kitchenId))) n++;
  }
  return n;
}

/** A kitchen screen with "Ticket printing" switched on just asked for tickets (it does so every 30 s and on every new ticket). */
const SCREEN_MS = 75000;
const screens = new Map(); // `${restaurantId}|${kitchenKey}` -> time
const screenSeen = (restaurantId, kitchenId) => { screens.set(`${restaurantId}|${kitchenKey(kitchenId)}`, Date.now()); };

/** Is anything able to print this kitchen's tickets right now: a print helper, or a kitchen screen that prints? */
const printerOnline = (restaurantId, kitchenId) => onlineCount(restaurantId, kitchenId) > 0
  || Date.now() - (screens.get(`${restaurantId}|${kitchenKey(kitchenId)}`) || 0) < SCREEN_MS;

const paperMm = () => (settings.get('kot_paper_mm') === '80' ? 80 : 58);

/** A bill is drawn by the app's own bill page (at job.page); a ticket is a ready page (job.html). */
function withPage(job) {
  if (job.kind !== 'bill') return { ...job, paper_mm: paperMm(), html: ticketHtml(job.ticket, { paperMm: paperMm(), duplicate: job.duplicate }) };
  const bill = job.ticket; // the stored bill: only what the helper needs is sent in the list
  return {
    id: job.id, kind: 'bill', kitchen_id: null, status: job.status, duplicate: false, created_at: job.created_at,
    paper_mm: bill.paper === '80mm' ? 80 : 58, page: `/helper-print/${job.id}`,
    ticket: { kind: 'bill', table: (bill.data && bill.data.tableLabel) || (bill.classic && bill.classic.header && bill.classic.header.tableLabel) || '' },
  };
}

/** What the helper needs to set itself up: the kitchens and what they print on. */
const config = (restaurant) => ({
  restaurant: { id: restaurant.id, name: restaurant.name },
  output: settings.get('kitchen_output'),
  paper_mm: paperMm(),
  kitchens: kitchens.list().map(k => ({ id: k.id, name: k.name, is_main: k.is_main === 1, prints: k.kot_enabled === 1 })),
});

/** Waiting tickets, oldest first: of every kitchen, or only of the kitchens this helper serves. */
const waiting = (serves = null) => jobsRepo.waitingAll(new Date(Date.now() - 60000).toISOString())
  .filter(row => !serves || serves.has(jobKey(row))).map(row => withPage(jobs.shapeRow(row)));

/** A made-up ticket for the helper's Test print. */
const sample = () => ({ paper_mm: paperMm(), html: ticketHtml({
  kind: 'new', table: 'Table 4', parcel: false, at: new Date().toISOString(),
  items: [{ name: 'Chicken Biryani', quantity: 2, note: 'less spicy' }, { name: 'Lime Soda', quantity: 1, note: '' }],
}, { paperMm: paperMm() }) });

/** Takes a ticket for this helper (two helpers never print the same one). */
const claim = (id) => withPage(jobs.claim(id));

/** The helper says a ticket is printed (ok) or could not be; the kitchen screens refresh. */
function report(id, ok, error) {
  const row = jobsRepo.byId(id);
  if (ok) jobs.printed(id); else jobs.failed(id, error);
  if (row) bus.emit(ctx.restaurantId(), 'print_job', { id, kitchenId: row.kitchen_id });
}

module.exports = { report, parseServes, sample, seenNow, onlineCount, screenSeen, printerOnline, config, waiting, claim, ONLINE_MS };
