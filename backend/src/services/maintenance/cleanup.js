'use strict';
/** Keeps the central database from growing for ever: old audit entries and finished support tickets are removed. */
const cfg = require('../../config/env');
const audit = require('../../repositories/central/audit.repo');
const codes = require('../../repositories/central/email-codes.repo');
const rootSessions = require('../../repositories/central/root-sessions.repo');
const tickets = require('../support/tickets');

const DAY_MS = 86400000;
const before = (days, now) => new Date(now - days * DAY_MS).toISOString();

/** Also drops expired email codes and root sessions. @returns { audit, tickets } how many rows were removed */
function run(now = Date.now()) {
  const iso = new Date(now).toISOString();
  codes.purge(iso);
  rootSessions.purgeExpired(iso);
  return {
    audit: cfg.AUDIT_RETENTION_DAYS > 0 ? audit.deleteBefore(before(cfg.AUDIT_RETENTION_DAYS, now)) : 0,
    tickets: cfg.TICKET_RETENTION_DAYS > 0 ? tickets.purgeFinished(before(cfg.TICKET_RETENTION_DAYS, now)) : 0,
  };
}

/** Runs now and then once a day. A failure is logged and never stops the server. */
function schedule() {
  const tick = () => {
    try {
      const out = run();
      if (out.audit || out.tickets) console.log(`[Cleanup] removed ${out.audit} audit entries and ${out.tickets} finished tickets`);
    } catch (e) { console.error('[Cleanup] failed:', e.message); }
  };
  tick();
  setInterval(tick, DAY_MS).unref();
}

module.exports = { run, schedule };
