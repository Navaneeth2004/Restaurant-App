'use strict';
/** /api/reports (admin only) */
const express = require('express');
const access = require('../middleware/access');
const feature = require('../middleware/feature');
const { handle } = require('../lib/http');
const { offsetFromQuery } = require('../lib/local-time');
const today = require('../services/reports/today');
const trends = require('../services/reports/trends');
const advanced = require('../services/reports/advanced');
const closingEmail = require('../services/reports/closing-email');

const router = express.Router();

// the floor view reads today's numbers and the recent history too, so those two stay open while it is on
router.get('/today', access.admin, feature.of('reports.analytics', 'admin.floor'), (req, res) => res.json(today.today(offsetFromQuery(req))));
router.get('/history', access.admin, feature.of('reports.history', 'admin.floor'), (req, res) => res.json(trends.history(req.query, offsetFromQuery(req))));
router.get('/revenue', access.admin, feature.of('reports.analytics'), (req, res) => res.json(trends.revenueChart(offsetFromQuery(req))));
// advanced analytics needs BOTH switches: the Analytics tab itself and the advanced part of it
router.get('/advanced', access.admin, feature.of('reports.analytics'), feature.of('reports.analytics_advanced'),
  (req, res) => res.json(advanced.build(req.query, offsetFromQuery(req))));

// "Send me a test": today's closing report so far, by email, whatever the schedule says
router.post('/daily-email/test', access.admin, feature.of('reports.daily_email'), handle(async (req, res) => {
  res.json({ sent_to: await closingEmail.sendTest(req.restaurantId, offsetFromQuery(req)) });
}));

module.exports = router;
