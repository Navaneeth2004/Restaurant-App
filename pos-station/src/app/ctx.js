'use strict';
/** The program's shared state: one object that every part of the main process reads and writes. `actions` is filled in at start-up so parts that call each other do not need to load each other. */
const { dataPaths } = require('../server/machine/paths');

module.exports = {
  cfg: null, configFile: '', win: null, tray: null, station: null, poller: null, api: null, update: null,
  quitting: false, stopping: false, blocker: null, pushTimer: null, sizeTimer: null,
  status: { state: 'idle', error: null, recent: [] },
  dirs: dataPaths(),
  actions: {},
};
