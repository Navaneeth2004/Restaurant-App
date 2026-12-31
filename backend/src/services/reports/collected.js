'use strict';
/**
 * Money customers paid into their accounts (old balances and advances), by payment method. It is cash received, not a sale:
 * the sale was counted on the day the bill was put on account, so this never changes revenue or GST.
 */
const { round2 } = require('../../lib/money');
const { dayRangeUtc } = require('../../lib/local-time');
const customers = require('../../repositories/orders/customers.repo');

/** What was received in the local days [from, to]: { total, count, byMethod: [{ method, total, count }] } */
function ofRange(from, to, offset) {
  const { lo, hi } = dayRangeUtc(from, to, offset);
  const byMethod = customers.receivedByMethod(lo, hi).map(r => ({ method: r.method || 'cash', total: round2(r.total), count: r.count }));
  return { total: round2(byMethod.reduce((s, r) => s + r.total, 0)), count: byMethod.reduce((s, r) => s + r.count, 0), byMethod };
}

const ofDay = (offset, day) => ofRange(day, day, offset);

module.exports = { ofRange, ofDay };
