'use strict';
/**
 * The loop of the helper: ask the server for waiting tickets, take each one, print it, say so. Nothing here knows about Electron or
 * printers: `print(job)` is given, so the loop is tested with a pretend printer.
 *
 * Events: 'state' ({ state: 'online' | 'offline' | 'unlinked' | 'blocked' (the plan does not include the helper right now: it keeps checking, slowly), error }), 'printed' (job), 'failed' (job, error).
 */
const { EventEmitter } = require('events');

class Poller extends EventEmitter {
  /** @param serves () => kitchen keys this helper prints for */
  constructor({ api, print, serves, intervalMs = 2000, maxBackoffMs = 30000, setTimer = setTimeout, clearTimer = clearTimeout }) {
    super();
    Object.assign(this, { api, print, serves, intervalMs, maxBackoffMs, setTimer, clearTimer });
    this.timer = null; this.running = false; this.failures = 0; this.state = null; this.busy = false;
  }

  start() { if (this.running) return; this.running = true; this.schedule(0); }
  stop() { this.running = false; if (this.timer) this.clearTimer(this.timer); this.timer = null; }
  schedule(ms) { if (this.running) this.timer = this.setTimer(() => { void this.run(); }, ms); }

  setState(state, error = null) {
    if (this.state !== state || (error || null) !== this.lastError) { this.state = state; this.lastError = error || null; this.emit('state', { state, error: this.lastError }); }
  }

  async run() {
    try { await this.tick(); this.failures = 0; this.setState('online'); this.schedule(this.intervalMs); }
    catch (e) {
      if (e && e.code === 'feature_disabled') { this.setState('blocked', e.message); this.schedule(60000); return; }
      if (e && (e.status === 401 || e.status === 403)) { this.stop(); this.setState('unlinked', e.message); return; }
      this.failures += 1;
      this.setState('offline', e && e.message);
      this.schedule(Math.min(this.maxBackoffMs, this.intervalMs * 2 ** this.failures));
    }
  }

  /** One round. Throws when the server cannot be reached (the loop then waits longer and tries again). */
  async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      const keys = this.serves();
      if (keys.length === 0) { await this.api.jobs(['-']); return; } // nothing set up yet: still say "I am here", take nothing
      const { waiting } = await this.api.jobs(keys);
      for (const job of waiting) await this.one(job);
    } finally { this.busy = false; }
  }

  async one(listed) {
    let job;
    try { job = await this.api.claim(listed.id); } catch (e) {
      if (e && (e.status === 409 || e.status === 404)) return; // someone else has it
      throw e;
    }
    try { await this.print(job); } catch (e) {
      const why = (e && e.message) || 'Printing failed';
      this.emit('failed', job, why);
      await this.api.failed(job.id, why);
      return;
    }
    await this.report(() => this.api.printed(job.id));
    this.emit('printed', job);
  }
}

/** Telling the server "printed" is retried a few times: if it never arrives the ticket would be offered again and print twice. */
Poller.prototype.report = async function report(send, tries = 4) {
  for (let i = 1; ; i++) {
    try { return await send(); } catch (e) {
      if (i >= tries || (e && e.status >= 400 && e.status < 500)) throw e;
      await new Promise(resolve => this.setTimer(resolve, 300 * i));
    }
  }
};

module.exports = { Poller };
