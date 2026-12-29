'use strict';
/** /api/export (admin) */
const express = require('express');

const router = express.Router();
router.use(require('./menu'));
router.use(require('./bill-styles'));
router.use(require('./revenue'));
router.use(require('./inventory'));
router.use(require('./gst'));

module.exports = router;
