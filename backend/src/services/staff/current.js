'use strict';
/** The name of the signed-in staff member (null when nobody is, e.g. a customer's own QR order). Names are what the bill log and reports keep. */
const ctx = require('../../db/context');

const name = () => { const s = ctx.get().staff; return s ? s.name : null; };

module.exports = { name };
