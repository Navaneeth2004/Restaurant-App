'use strict';
/** The dashboard numbers for the restaurant's current local day. */
const reports = require('../../repositories/orders/reports.repo');
const refunds = require('./refunds');
const collected = require('./collected');
const { round2 } = require('../../lib/money');
const { localToday } = require('../../lib/local-time');

function today(offset) {
  const day = localToday(offset);
  const totals = reports.todayTotals(offset, day);
  const occ = reports.occupancy();
  const back = refunds.ofDay(offset, day);
  return {
    revenue: round2(totals.total - back.net),
    refunds: { count: back.count, total: back.total },
    /** Cash and other money customers paid into their accounts today: received, not sold, so it is not in revenue. */
    collected: collected.ofDay(offset, day),
    ordersCount: totals.session_count,          // visits, not kitchen rounds
    activeOrders: reports.activeCount(),
    occupiedTables: occ.occupiedTables,
    dineInSeatsTotal: occ.seatsTotal,
    dineInSeatsFilled: occ.seatsFilled,
    parcelsActive: occ.parcelsActive,
    topItems: reports.topItems(offset, day),
    paymentBreakdown: refunds.netPayments(reports.paymentBreakdown(offset, day), back.byMethod),
  };
}

module.exports = { today };
