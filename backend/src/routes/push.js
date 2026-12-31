'use strict';
/** /api/push: an admin turns "alert me when the app is closed" on or off for this browser (web push, used by Leak Guard). */
const express = require('express');
const access = require('../middleware/access');
const feature = require('../middleware/feature');
const { handle } = require('../lib/http');
const ctx = require('../db/context');
const push = require('../services/push/push');

const router = express.Router();
const SETTINGS = feature.of('admin.restaurant');
const me = () => ctx.get().staff.id;

router.get('/key', access.admin, SETTINGS, handle((req, res) => res.json({ key: push.publicKey(), ...push.mine(me()) })));
router.post('/subscribe', access.admin, SETTINGS, handle((req, res) => res.status(201).json(push.subscribe(me(), req.body))));
router.post('/unsubscribe', access.admin, SETTINGS, handle((req, res) => res.json(push.unsubscribe(req.body))));

module.exports = router;
