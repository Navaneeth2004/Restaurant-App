'use strict';
/** What a person asks the station to do from the window: change settings, make the first owner, back up, restore. (The state and the checks are in station.js.) */
const { EventEmitter } = require('events');
const path = require('path');
const fs = require('fs');
const { validPort } = require('./env');
const backups = require('./machine/backups');
const network = require('./machine/network');
const cli = require('./cli');
const { portBusy } = require('./supervisor-probes');

class Actions extends EventEmitter {
  // ---- things the person does ----
  /** Port and second backup place. The server restarts so it uses them. */
  async configure({ port, copyDir, wait = false }) {
    const p = validPort(port);
    if (!p) throw new Error('Choose a port between 1024 and 65535, or 80. The usual one is 4000.');
    if (copyDir && path.resolve(copyDir) === path.resolve(this.o.dirs.backups)) throw new Error('The second place must be a different folder from the main backups.');
    const old = this.settings();
    this.o.saveCfg({ ...this.o.getCfg(), station: { ...old, port: p, copyDir: copyDir || '' } });
    // looking at the firewall and restarting the server take several seconds: the person gets their answer now, and the screen follows
    const applied = this.applySettings();
    if (wait) await applied; else applied.catch((e) => this.o.log(`applying the settings failed: ${e.message}`));
    return { portChanged: p !== old.port };
  }

  /**
   * Another program holds the port and does not let go: use the next free one, say so in plain words, and start again. Nobody has to
   * understand ports. (The Windows rule covers this program, not one number, so tablets keep working.)
   */
  async moveToFreePort() {
    if (this.moving) return;
    this.moving = true;
    try {
      const was = this.settings().port; const why = this.sup ? this.sup.info.message : '';
      let port = 4000;
      while (port < 4030 && (port === was || await portBusy(port))) port += 1;
      if (port >= 4030) {   // nothing is free: it stays blocked, and the person is told what to do
        this.o.saveCfg({ ...this.o.getCfg(), station: { ...this.settings(), notice: `${why} No other port is free either. Restart this computer, then open POS Station again. If it happens again, use Tools, Make a file for support.` } });
        this.changed(); return;
      }
      this.o.saveCfg({ ...this.o.getCfg(), station: { ...this.settings(), port, notice: `${why} So the POS now uses port ${port}. Tablets and phones need the new address: ${network.urlFor(this.settings().name ? `${this.settings().name}.local` : this.address(), port)}` } });
      await this.refreshFirewall();
      await this.start();
    } finally { this.moving = false; }
  }

  clearNotice() { this.o.saveCfg({ ...this.o.getCfg(), station: { ...this.settings(), notice: '' } }); this.changed(); }

  /** The short name tablets type (restaurant -> restaurant.local). Empty switches it off. */
  async setName(name) {
    const n = String(name || '').trim().toLowerCase();
    if (n && !/^[a-z0-9]([a-z0-9-]{0,28}[a-z0-9])?$/.test(n)) throw new Error('Use letters, numbers and dashes only (for example restaurant or sunrise-cafe), up to 30 characters.');
    this.o.saveCfg({ ...this.o.getCfg(), station: { ...this.settings(), name: n } });
    this.mdns.probe(); this.changed();
    return n;
  }

  async applySettings() {
    await Promise.all([this.refreshFirewall(), this.refreshBackups()]);
    if (this.sup && this.sup.wanted) await this.restart();
  }

  /** The first look at the data failed (the first start after installing can be slow): look again, and start the POS if a restaurant exists. */
  async retry() {
    await this.refreshRestaurants();
    if (this.cache.restaurants && this.cache.restaurants.length && this.o.located.ready) await this.start();
    this.changed();
  }

  /** The first owner and restaurant, with no email code (this PC has no mail server). The window starts the POS next, so it can show the progress. */
  async createOwner(form) {
    const f = Object.fromEntries(Object.entries(form || {}).map(([k, v]) => [k, String(v === undefined || v === null ? '' : v)]));
    // the password and PIN go in on stdin: on a command line every program on this PC could read them
    const made = await this.admin(['create-owner', '--email', f.email, '--phone', f.phone, '--restaurant', f.restaurant, '--admin-name', f.adminName, '--stdin'],
      { input: JSON.stringify({ password: f.password, 'admin-pin': f.adminPin }) });
    await this.refreshRestaurants();
    return made;
  }

  async resetPassword(email, password) { await this.admin(['reset-owner-password', '--email', email, '--stdin'], { input: JSON.stringify({ password }) }); }

  async firstRestaurantId() {
    await this.refreshRestaurants();
    const first = (this.cache.restaurants || [])[0];
    if (!first) throw new Error('Set up the restaurant first.');
    return first.id;
  }
  /** A code that lets the printer part of this app join the local server. */
  async helperCode() { return this.admin(['helper-code', await this.firstRestaurantId()]); }

  async backupNow() {
    const r = await cli.run(this.tool(), ['backup-all'], { timeoutMs: 600000 });
    if (r.code !== 0) throw new Error(r.stderr.trim().split('\n').pop() || 'The backup failed.');
    await this.refreshBackups();
  }

  /** Puts a copy back for every restaurant in it. The server is stopped for this and started again. */
  async restore(name) {
    if (!backups.list(this.o.dirs.backups).some(c => c.name === name)) throw new Error('That backup was not found.');
    await this.refreshRestaurants();
    const wasRunning = !!(this.sup && this.sup.wanted);
    await this.stop();
    try {
      let restored = 0;
      for (const r of this.cache.restaurants || []) {
        if (!fs.existsSync(path.join(this.o.dirs.backups, name, 'tenants', `${r.id}.db`))) continue;
        await this.admin(['restore-copy', r.id, name], { timeoutMs: 600000 }); restored += 1;
      }
      if (!restored) throw new Error('That backup does not hold your restaurant.');
      return { restored };
    } finally { await this.refreshBackups(); if (wasRunning) await this.start(); }
  }
}

module.exports = { Actions };
