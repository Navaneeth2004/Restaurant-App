'use strict';
/** /api/reports (admin only) */
const express = require('express');
const access = require('../middleware/access');
const feature = require('../middleware/feature');
const { handle } = require('../lib/http');
const { offsetFromQuery, dayOffsetFromQuery } = require('../lib/local-time');
const today = require('../services/reports/today');
const trends = require('../services/reports/trends');
const advanced = require('../services/reports/advanced');
const closingEmail = require('../services/reports/closing-email');
const control = require('../services/reports/control');

const router = express.Router();

// Reports file days by the BUSINESS day (see lib/local-time); the heatmap keeps real clock hours.
// the floor view reads today's numbers and the recent history too, so those two stay open while it is on
router.get('/today', access.admin, feature.of('reports.analytics', 'admin.floor'), (req, res) => res.json(today.today(dayOffsetFromQuery(req))));
router.get('/history', access.admin, feature.of('reports.history', 'admin.floor'), (req, res) => res.json(trends.history(req.query, dayOffsetFromQuery(req))));
router.get('/revenue', access.admin, feature.of('reports.analytics'), (req, res) => res.json(trends.revenueChart(dayOffsetFromQuery(req))));
// advanced analytics needs BOTH switches: the Analytics tab itself and the advanced part of it
router.get('/advanced', access.admin, feature.of('reports.analytics'), feature.of('reports.analytics_advanced'),
  (req, res) => res.json(advanced.build(req.query, dayOffsetFromQuery(req), offsetFromQuery(req))));

// who did what: bills closed and money taken, and what was cancelled, discounted, given free or changed, per person
router.get('/control', access.admin, feature.of('reports.deleted'), (req, res) => res.json(control.build(req.query, dayOffsetFromQuery(req))));

// "Send me a test": today's closing report so far, by email, whatever the schedule says
router.post('/daily-email/test', access.admin, feature.of('reports.daily_email'), handle(async (req, res) => {
  res.json({ sent_to: await closingEmail.sendTest(req.restaurantId, dayOffsetFromQuery(req)) });
}));

module.exports = router;
