'use strict';
/** /api/root — the root console API (platform operator only). Authentication happens in middleware/gate/root-gate.js. */
const express = require('express');

const router = express.Router();
router.use(require('./auth'));
router.use(require('./overview'));
router.use(require('./restaurants'));
router.use(require('./features'));
router.use(require('./actions'));
router.use(require('./tickets'));
router.use(require('./transfer'));
router.use(require('./notifications'));
router.use(require('./bill-styles'));

module.exports = router;
