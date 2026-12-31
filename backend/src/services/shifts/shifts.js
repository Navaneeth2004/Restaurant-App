'use strict';
/**
 * Cash shifts (one drawer for the restaurant). Opening, paying cash in or out, and closing each need an admin's or a supervisor's PIN.
 * The cash the app expects at closing = the opening float + cash taken for bills closed during the shift + cash customers handed over for their
 * accounts (dues and advances) + paid in - paid out - cash refunded by credit notes. Each amount counts in the shift open when the money moved.
 * A split bill counts only its cash part; a cash bill counts what the guest handed over minus the change.
 */
const { fail } = require('../../lib/http');
const { clip, isNum } = require('../../lib/input');
const { parseJson } = require('../../lib/json');
const { round2 } = require('../../lib/money');
const repo = require('../../repositories/shifts/shifts.repo');
const customers = require('../../repositories/orders/customers.repo');
const creditNotes = require('../../repositories/orders/credit-notes.repo');
const approvals = require('../staff/approvals');
const signedIn = require('../staff/current');
const leakGuard = require('../orders/leak-guard');

const MAX = 10000000;
const money = (v, label) => {
  if (!isNum(v) || v < 0 || v > MAX) fail(400, `${label} is not valid.`);
  return round2(v);
};

function cashOf(row) {
  if (row.payment_method === 'cash') return (row.amount_paid || 0) - (row.change_amount || 0);
  if (row.payment_method !== 'split') return 0;
  const parts = parseJson(row.payment_details, []);
  return Array.isArray(parts) ? parts.filter(p => p && p.method === 'cash').reduce((s, p) => s + (Number(p.amount) || 0), 0) : 0;
}

/** A shift with its live figures (a closed shift keeps what was worked out when it closed). */
function figures(shift, now = new Date().toISOString()) {
  const moves = repo.moves(shift.id);
  if (shift.closed_at) return { ...shift, moves };
  const sum = (kind) => round2(moves.filter(m => m.kind === kind).reduce((s, m) => s + m.amount, 0));
  const cashSales = round2(repo.paymentsBetween(shift.opened_at, now).reduce((s, r) => s + cashOf(r), 0));
  // money counts in the shift that was open when it physically moved: customers' cash in, refunds out (an advance used on a bill is no new cash)
  const khataCash = customers.cashReceivedBetween(shift.opened_at, now);
  const cashRefunds = creditNotes.cashRefundedBetween(shift.opened_at, now);
  const paidIn = sum('in');
  const paidOut = sum('out');
  return { ...shift, moves, cash_sales: cashSales, khata_cash: khataCash, cash_refunds: cashRefunds, paid_in: paidIn, paid_out: paidOut, expected_cash: round2(shift.opening_float + cashSales + khataCash + paidIn - paidOut - cashRefunds) };
}

const current = () => { const s = repo.current(); return s ? figures(s) : null; };
const list = (limit = 200) => repo.latest(limit).map(s => figures(s));
const openShift = () => { const s = repo.current(); if (!s) fail(409, 'No shift is open.', { code: 'no_shift' }); return s; };

async function open(body, pin) {
  if (repo.current()) fail(409, 'A shift is already open.', { code: 'shift_open' });
  const opening = money(body.opening_float ?? 0, 'The opening cash');
  const who = await approvals.approver(pin, { action: 'shift' });
  repo.open({ at: new Date().toISOString(), by: signedIn.name() || who.name, approvedBy: who.name, float: opening });
  return current();
}

async function move(body, pin) {
  openShift();
  const kind = body.kind === 'in' ? 'in' : body.kind === 'out' ? 'out' : null;
  if (!kind) fail(400, 'Choose cash in or cash out.');
  const amount = money(body.amount, 'The amount');
  if (amount <= 0) fail(400, 'The amount must be more than zero.');
  const reason = clip(body.reason, 200);
  if (reason.length < 3) fail(400, 'Say what the money was for.');
  const who = await approvals.approver(pin, { action: 'shift' });
  repo.addMove({ shiftId: openShift().id, at: new Date().toISOString(), kind, amount, reason, by: signedIn.name() || who.name, approvedBy: who.name });
  return current();
}

async function close(body, pin) {
  const shift = openShift();
  const counted = money(body.counted_cash, 'The counted cash');
  const who = await approvals.approver(pin, { action: 'shift' });
  const at = new Date().toISOString();
  const f = figures(shift, at);
  repo.close(shift.id, {
    at, by: signedIn.name() || who.name, approvedBy: who.name, cashSales: f.cash_sales, khataCash: f.khata_cash, cashRefunds: f.cash_refunds, paidIn: f.paid_in, paidOut: f.paid_out,
    expected: f.expected_cash, counted, difference: round2(counted - f.expected_cash), note: clip(body.note, 300) || null,
  });
  const closed = figures(repo.byId(shift.id));
  leakGuard.checkShift({ difference: round2(counted - f.expected_cash), expected: f.expected_cash, counted, by: signedIn.name() || who.name });
  return closed;
}

module.exports = { current, list, open, move, close };
