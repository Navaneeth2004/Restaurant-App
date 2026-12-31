'use strict';
/**
 * Everything about running the POS on this PC: the server process, the address for tablets, the firewall, backups, the first owner.
 * No Electron in here (the window and the tray are in main.js), so it can be tested on its own.
 */
const fs = require('fs');
const { Supervisor } = require('./supervisor');
const { Actions } = require('./station-actions');
const { buildEnv } = require('./env');
const network = require('./machine/network');
const firewall = require('./machine/firewall');
const backups = require('./machine/backups');
const checks = require('./checks');
const cli = require('./cli');
const { Responder } = require('./machine/mdns');

const EVERY = { network: 15000, firewall: 30000, backups: 300000, orders: 120000 };

class Station extends Actions {
  /** @param o { located, dirs, getCfg, saveCfg, log, ... injected: cliJson, fw, qr, interfaces, supervisorOptions } */
  constructor(o) {
    super();
    this.o = o;
    this.cliJson = o.cliJson || cli.json;
    this.fw = o.fw || firewall;
    this.mdns = new Responder({ name: () => this.settings().name, addresses: () => this.addresses().map(a => a.address), log: (l) => o.log(l), socket: o.mdnsSocket });
    this.timers = []; this.sup = null; this.cache = { firewall: { open: false }, networks: [], restaurants: null, orders: null, backup: backups.status(o.dirs.backups), qrFor: '', qr: '' };
  }

  settings() { return this.o.getCfg().station; }
  addresses() { return network.lanAddresses(this.o.interfaces); }
  address() { return (this.addresses()[0] || { address: '' }).address; }
  url() { return network.urlFor(this.address(), this.settings().port); }
  /** The short address, when a name is set (restaurant -> http://restaurant.local). */
  nameUrl() { const n = this.settings().name; return n ? network.urlFor(`${n}.local`, this.settings().port) : ''; }

  env() {
    const s = this.settings();
    return buildEnv({ port: s.port, dataDir: this.o.dirs.data, backupDir: this.o.dirs.backups, copyDir: s.copyDir, backupHour: s.backupHour, publicUrl: this.url() });
  }
  tool() { return { nodeExe: this.o.located.nodeExe, adminJs: this.o.located.adminJs, cwd: this.o.located.backendDir, env: this.env() }; }
  admin(args, options) { return this.cliJson(this.tool(), args, options); }

  // ---- the server ----
  supervisor() {
    if (this.sup) return this.sup;
    const l = this.o.located;
    fs.mkdirSync(this.o.dirs.logs, { recursive: true });
    this.sup = new Supervisor({ command: l.nodeExe, args: [l.serverJs], cwd: l.backendDir, env: () => this.env(), port: this.settings().port, pidFile: this.o.dirs.pid, ours: l.serverJs, log: (line) => this.o.log(`server: ${line}`), ...(this.o.supervisorOptions || {}) });
    this.sup.on('state', (i) => { void this.refreshOrders(); this.changed(); if (i.state === 'blocked') void this.moveToFreePort().catch((e) => this.o.log(`moving to another port failed: ${e.message}`)); });
    this.sup.on('health', () => this.changed());
    return this.sup;
  }
  async start() {
    if (!this.o.located.ready) throw new Error('The server files are missing. Run the POS Station installer again.');
    this.sup = null;
    await this.supervisor().start();
  }
  async stop() { if (this.sup) await this.sup.stop(); }
  async restart() { await this.stop(); await this.start(); }

  /** Begins the work in the background: the server (unless told not to) and the regular checks of network, firewall and backups. */
  async begin() {
    if (!this.settings().lastIp && this.address()) this.o.saveCfg({ ...this.o.getCfg(), station: { ...this.settings(), lastIp: this.address() } });
    await Promise.all([this.refreshFirewall(), this.refreshBackups(), this.refreshRestaurants()]);
    if (this.o.located.ready && this.cache.restaurants && this.cache.restaurants.length) void this.start().catch((e) => this.o.log(`start failed: ${e.message}`));
    this.mdns.start();
    this.timers = [
      setInterval(() => { this.mdns.announce(); this.changed(); }, EVERY.network),   // the address is read live: telling the window is what shows a change
      setInterval(() => { void this.refreshFirewall(); }, EVERY.firewall),
      setInterval(() => { void this.refreshBackups(); }, EVERY.backups), setInterval(() => { void this.refreshOrders(); }, EVERY.orders),
    ];
    this.changed();
  }
  async end() { this.timers.forEach(clearInterval); this.timers = []; this.mdns.stop(); await this.stop(); }

  // ---- what is known about this PC ----
  async refreshFirewall() {
    try { this.cache.firewall = await this.fw.status(this.settings().port, undefined, this.o.located.nodeExe); this.cache.networks = await this.fw.networks(); } catch { /* the next try will do */ }
    this.changed();
  }
  async refreshBackups() {
    const s = this.settings();
    this.cache.backup = { ...backups.status(this.o.dirs.backups), list: backups.list(this.o.dirs.backups).slice(0, 14), dir: this.o.dirs.backups };
    this.cache.second = backups.secondPlace(s.copyDir);
    this.changed();
  }
  async refreshRestaurants() {
    if (!this.o.located.ready) return;
    try { this.cache.restaurants = (await this.admin(['station-status'], { timeoutMs: 90000 })).restaurants; this.cache.error = ''; } catch (e) { this.cache.error = e.message; this.o.log(`status failed: ${e.message}`); }
  }
  async refreshOrders() {
    if (!this.sup || this.sup.info.state !== 'running') return;
    await this.refreshRestaurants();
    const times = (this.cache.restaurants || []).map(r => r.last_order_at).filter(Boolean).sort();
    this.cache.orders = times.length ? times[times.length - 1] : null;
    this.changed();
  }

  /** True once it is known that no restaurant exists yet: the set-up wizard is due. */
  needsOwner() { return !!this.cache.restaurants && this.cache.restaurants.length === 0; }

  changed() { this.emit('change'); }

  addressChange() {
    const now = this.address(); const was = this.settings().lastIp;
    return was && now && was !== now ? { from: was, to: now } : null;
  }
  acceptAddress() { this.o.saveCfg({ ...this.o.getCfg(), station: { ...this.settings(), lastIp: this.address() } }); this.changed(); }

  /** 'ok' | 'warn' | 'bad' for the tray colour. */
  level() {
    const state = this.sup ? this.sup.info.state : 'stopped';
    if (this.cache.restaurants && !this.cache.restaurants.length) return 'warn';
    if (['crashed', 'blocked'].includes(state)) return 'bad';
    if (state === 'stopped' || state === 'starting') return 'warn';
    const b = this.cache.backup;
    return b.stale || b.lowDisk || this.addressChange() || !this.cache.firewall.open ? 'warn' : 'ok';
  }

  async qr() {
    const url = this.url();
    if (!url) return '';
    if (this.cache.qrFor !== url) {
      try { this.cache.qr = await (this.o.qr || require('./qr').dataUrl)(url, this.o.located.backendDir); this.cache.qrFor = url; } catch { this.cache.qr = ''; }
    }
    return this.cache.qr;
  }

  async snapshot() {
    const s = this.settings();
    const server = this.sup ? this.sup.info : { state: 'stopped', message: '', restarts: 0, since: Date.now(), pid: 0 };
    return {
      ready: this.o.located.ready, port: s.port, copyDir: s.copyDir, dataDir: this.o.dirs.data, logsDir: this.o.dirs.logs, server,
      addresses: this.addresses(), url: this.url(), name: s.name, nameUrl: this.nameUrl(), nameState: this.mdns.state(), nameRival: this.mdns.rival, notice: s.notice, qr: await this.qr(), addressChange: this.addressChange(),
      firewall: this.cache.firewall, networks: this.cache.networks, backup: this.cache.backup, second: this.cache.second || null,
      restaurants: this.cache.restaurants, startError: this.cache.error || '', lastOrder: this.cache.orders, level: this.level(),
    };
  }

  async runChecks() {
    await Promise.all([this.refreshFirewall(), this.refreshBackups()]);
    return checks.evaluate({
      paths: this.o.located, dataPaths: this.o.dirs, settings: this.settings(), supervisor: this.sup ? this.sup.info : { state: 'stopped', message: '' },
      firewall: this.cache.firewall, networks: this.cache.networks, addresses: this.addresses(), backup: this.cache.backup, second: this.cache.second || null,
    });
  }
}

module.exports = { Station };
