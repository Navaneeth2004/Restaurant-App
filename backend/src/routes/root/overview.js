'use strict';
const express = require('express');
const access = require('../../middleware/access');
const { overview } = require('../../services/root/overview');
const audit = require('../../services/root/audit');

const router = express.Router();

router.get('/overview', access.root, (req, res) => res.json(overview()));
router.get('/audit', access.root, (req, res) => res.json(audit.list(req.query)));
router.get('/audit/count', access.root, (req, res) => res.json(audit.count(req.query)));

module.exports = router;
