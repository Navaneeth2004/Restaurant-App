'use strict';
/** Gives a job that may never finish (a printer that has gone quiet) a time limit, so one stuck job cannot stop everything behind it. */

function withTimeout(promise, ms, message) {
  let timer;
  const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

module.exports = { withTimeout };
