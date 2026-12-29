'use strict';
/** /api/print-helper: the admin downloads the print helper's installer (only while the plan includes the print helper). */
const express = require('express');
const access = require('../middleware/access');
const feature = require('../middleware/feature');
const { handle, fail } = require('../lib/http');
const installer = require('../services/print/installer');

const router = express.Router();
const on = feature.of('print.helper');

router.get('/info', access.admin, on, handle((req, res) => res.json(installer.info())));
router.get('/download', access.admin, on, handle((req, res) => {
  const l = installer.latest();
  if (!l) fail(404, 'The installer has not been uploaded to the server yet.');
  res.download(l.path, l.file);
}));

module.exports = router;
