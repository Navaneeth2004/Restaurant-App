'use strict';
/** Credit notes (a refund after a bill was closed): read what can still be refunded, and issue a note with an approval PIN and a reason. */
const express = require('express');
const access = require('../../middleware/access');
const feature = require('../../middleware/feature');
const { handle } = require('../../lib/http');
const creditNotes = require('../../services/credit-notes');

const router = express.Router();

router.get('/:id/credit-notes', access.admin, feature.of('reports.history'), handle((req, res) => res.json(creditNotes.forOrder(req.params.id))));
router.post('/:id/credit-note', access.admin, feature.of('reports.history'), handle(async (req, res) => res.status(201).json(await creditNotes.issue(req.params.id, req.body))));

module.exports = router;
