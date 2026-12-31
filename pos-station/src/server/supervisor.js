'use strict';
/**
 * Keeps the POS server running: starts it, waits until it answers, restarts it after a crash (a little longer each time, so a broken
 * install does not spin), and stops it politely so the databases close cleanly. It never kills a program it did not start.
 * States: stopped, starting, running, crashed (waiting to restart), blocked (the port is taken by something else).
 */
const { EventEmitter } = require('events');
const childProcess = require('child_process');
const fs = require('fs');
const { portBusy, healthy, staleOwn, holderOf } = require('./supervisor-probes');

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

class Supervisor extends EventEmitter {
  /**
   * @param command, args, cwd, env (an object, or a function that gives it fresh at each start)  how to start the server; port; pidFile (optional)
   * @param log  (line) => void, every line the server prints
   * @param backoff  waits in ms before each restart; stableMs: running this long forgets earlier crashes
   * @param injected  spawn / isBusy / isHealthy / findStale / kill: for tests
   */
  constructor(o) {
    super();
    this.o = { backoff: [1000, 2000, 5000, 10000, 30000], retryMs: 2000, stableMs: 60000, startTimeoutMs: 40000, healthEveryMs: 5000, log: () => {}, ...o };
    this.spawn = o.spawn || childProcess.spawn;
    this.isBusy = o.isBusy || portBusy;
    this.isHealthy = o.isHealthy || healthy;
    this.findHolder = o.findHolder || holderOf;
    this.findStale = o.findStale || (() => staleOwn(o.pidFile));
    this.kill = o.kill || ((pid) => process.kill(pid));
    this.info = { state: 'stopped', message: '', pid: 0, restarts: 0, since: Date.now() };
    this.wanted = false; this.child = null; this.timers = []; this.crashes = 0; this.generation = 0;
  }

  set(state, message = '') {
    this.info = { ...this.info, state, message, since: Date.now(), pid: this.child ? this.child.pid : 0 };
    this.emit('state', this.info);
  }

  async start() {
    if (this.wanted && ['starting', 'running', 'crashed'].includes(this.info.state)) return;
    this.wanted = true; this.crashes = 0;
    await this.launch();
  }

  async launch() {
    const gen = ++this.generation;
    this.set('starting');
    const stale = this.findStale();
    if (stale) { this.o.log(`[app] stopping an older server (process ${stale})`); try { this.kill(stale); } catch { /* already gone */ } await sleep(1500); }
    const taken = await this.portTaken();
    if (taken) {
      this.wanted = false;
      return this.set('blocked', `${taken.name ? `"${taken.name}"` : 'Another program'} is using port ${this.o.port}.`);
    }
    if (gen !== this.generation || !this.wanted) return undefined;
    const child = this.spawn(this.o.command, this.o.args, { cwd: this.o.cwd, env: typeof this.o.env === 'function' ? this.o.env() : this.o.env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe', 'ipc'] });
    this.child = child;
    if (this.o.pidFile && child.pid) { try { fs.writeFileSync(this.o.pidFile, String(child.pid)); } catch { /* not essential */ } }
    const lines = (stream) => { let rest = ''; stream.on('data', (d) => { const parts = (rest + d).split(/\r?\n/); rest = parts.pop(); parts.forEach(l => l && this.o.log(l)); }); };
    lines(child.stdout); lines(child.stderr);
    child.on('error', (e) => this.o.log(`[app] could not start the server: ${e.message}`));
    child.on('exit', (code) => this.onExit(child, gen, code));
    this.set('starting');
    return this.waitUntilUp(gen, child);
  }

  /** The port may be held for a moment (a server that is still closing, a program that is just starting): look a few times before giving up. @returns null when it is free, else who has it */
  async portTaken() {
    for (let i = 0; i < 4; i += 1) {
      if (!(await this.isBusy(this.o.port))) return null;
      if (i < 3) await sleep(this.o.retryMs);
    }
    const holder = (await this.findHolder(this.o.port)) || { pid: 0, name: '', command: '' };
    if (holder.pid && this.o.ours && holder.command.toLowerCase().includes(this.o.ours.toLowerCase())) {   // an older server of this very install, left over: ours to stop
      this.o.log(`[app] stopping an older server (process ${holder.pid})`);
      try { this.kill(holder.pid); } catch { /* already gone */ }
      await sleep(1500);
      if (!(await this.isBusy(this.o.port))) return null;
    }
    return holder;
  }

  async waitUntilUp(gen, child) {
    const until = Date.now() + this.o.startTimeoutMs;
    while (gen === this.generation && this.child === child && Date.now() < until) {
      if (await this.isHealthy(this.o.port)) {
        if (gen !== this.generation || this.child !== child) return;
        this.set('running');
        this.upAt = Date.now();
        this.watch(gen, child);
        return;
      }
      await sleep(500);
    }
    if (gen === this.generation && this.child === child) { this.o.log('[app] the server did not answer in time'); this.stopChild(child); }
  }

  /** While running, a server that stops answering but is still alive is restarted after a few failures in a row. */
  watch(gen, child) {
    let misses = 0;
    const timer = setInterval(async () => {
      if (gen !== this.generation || this.child !== child) { clearInterval(timer); return; }
      misses = (await this.isHealthy(this.o.port)) ? 0 : misses + 1;
      this.emit('health', misses === 0);
      if (misses >= 4) { clearInterval(timer); this.o.log('[app] the server stopped answering; restarting it'); this.stopChild(child); }
    }, this.o.healthEveryMs);
    this.timers.push(timer);
  }

  onExit(child, gen, code) {
    this.timers.forEach(clearInterval); this.timers = [];
    if (this.child === child) this.child = null;
    if (this.o.pidFile) { try { fs.unlinkSync(this.o.pidFile); } catch { /* none */ } }
    if (gen !== this.generation) return;
    if (!this.wanted) { this.set('stopped'); return; }
    if (this.upAt && Date.now() - this.upAt > this.o.stableMs) this.crashes = 0;
    this.upAt = 0;
    const wait = this.o.backoff[Math.min(this.crashes, this.o.backoff.length - 1)];
    this.crashes += 1;
    this.info = { ...this.info, restarts: this.info.restarts + 1 };
    this.set('crashed', `The server stopped (code ${code}). Starting it again in ${Math.round(wait / 1000)} s.`);
    const timer = setTimeout(() => { if (this.wanted && this.generation === gen) void this.launch(); }, wait);
    this.timers.push(timer);
  }

  /** Politely first (the server closes its databases), by force after a few seconds. */
  stopChild(child) {
    try { child.send('shutdown'); } catch { /* the channel is gone */ }
    const force = setTimeout(() => { try { child.kill(); } catch { /* gone */ } }, 8000);
    child.once('exit', () => clearTimeout(force));
  }

  async stop() {
    this.wanted = false; this.generation += 1;
    this.timers.forEach((t) => { clearInterval(t); clearTimeout(t); }); this.timers = [];
    const child = this.child;
    if (!child) { this.set('stopped'); return; }
    await new Promise((resolve) => { child.once('exit', resolve); this.stopChild(child); });
    this.child = null;
    this.set('stopped');
  }

  async restart() { await this.stop(); await this.start(); }
}

module.exports = { Supervisor };
