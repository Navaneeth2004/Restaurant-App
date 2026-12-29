'use strict';
/**
 * Moves a running visit to another table. An EMPTY target takes the visit over ("transfer"); an OCCUPIED target
 * absorbs it into its own visit ("merge": one bill, the old table becomes empty). Only open rounds move, so closed
 * bills and history are never touched, and the rounds keep their own kitchen state.
 */
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { isParcelId } = require('../../lib/ids');
const orders = require('../../repositories/orders/orders.repo');
const tables = require('../../repositories/catalog/tables.repo');
const { requireTable } = require('./session');
const kot = require('../print/kot');

const brief = (t) => ({ id: t.id, label: t.label });

/** @returns { mode: 'transfer'|'merge', from, to, orders } */
function moveTable(fromId, toId) {
  const from = requireTable(fromId);
  const to = requireTable(toId);
  if (from.id === to.id) fail(400, 'Choose a different table.');
  if (isParcelId(from.id) || isParcelId(to.id)) fail(400, 'Parcel slots cannot be moved or merged.');

  const result = tx(() => {
    const fromSession = orders.latestSessionId(from.id);
    if (!fromSession) fail(409, `${from.label} has no running order to move.`);
    const toSession = orders.countOpenAtTable(to.id) > 0 ? orders.latestSessionId(to.id) : null;

    const moved = orders.openInSession(from.id, fromSession).map(o => o.id);
    orders.moveOpen(from.id, fromSession, to.id, toSession || fromSession);
    tables.setStatus(from.id, 'empty');
    tables.setStatus(to.id, orders.activeForTable(to.id) ? 'occupied' : 'waiting_bill');
    return { mode: toSession ? 'merge' : 'transfer', from: brief(from), to: brief(to), orders: moved.map(orders.withItems) };
  });
  kot.afterMove(result);
  return result;
}

module.exports = { moveTable };
