'use strict';
/**
 * Customer accounts (khata) and advances. A bill closed "on account" adds what is unpaid to the customer's balance; money they hand over
 * lowers it, and below zero it is an advance held for them (the next bills on account use it up). Putting a bill on account and receiving
 * money both need an admin's or a supervisor's PIN; a customer can have a credit limit.
 */
const { fail } = require('../../lib/http');
const { clip, isNum } = require('../../lib/input');
const { normalizePhone } = require('../../lib/phone');
const { round2 } = require('../../lib/money');
const repo = require('../../repositories/orders/customers.repo');
const approvals = require('../staff/approvals');
const signedIn = require('../staff/current');

const MAX_AMOUNT = 10000000;
const RECEIVE_METHODS = ['cash', 'upi', 'card', 'cheque'];

function fields(body, existing = {}) {
  const name = clip(body.name !== undefined ? body.name : existing.name, 80);
  if (!name) fail(400, 'Please enter the customer\'s name.');
  const phoneRaw = body.phone !== undefined ? body.phone : existing.phone;
  const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
  if (phoneRaw && !phone) fail(400, 'That phone number is not valid.');
  let limit = body.credit_limit !== undefined ? body.credit_limit : existing.credit_limit ?? null;
  if (limit === '' || limit === null) limit = null;
  else if (!isNum(Number(limit)) || Number(limit) < 0 || Number(limit) > MAX_AMOUNT) fail(400, 'The credit limit must be an amount of 0 or more.');
  else limit = round2(Number(limit));
  return { name, phone, creditLimit: limit, note: clip(body.note !== undefined ? body.note : existing.note, 200) || null };
}

/** A new customer; the same phone number gives the customer that already has it (nobody is added twice). */
function create(body = {}) {
  const f = fields(body);
  const existing = f.phone ? repo.byPhone(f.phone) : null;
  if (existing) return existing;
  return repo.byId(repo.insert({ ...f, createdAt: new Date().toISOString() }));
}

function update(id, body = {}) {
  const existing = repo.byId(id);
  if (!existing) fail(404, 'Customer not found');
  const f = fields(body, existing);
  const other = f.phone ? repo.byPhone(f.phone) : null;
  if (other && other.id !== existing.id) fail(409, 'Another customer already has that phone number.');
  repo.update(id, { ...f, active: body.active === undefined ? existing.active : (body.active ? 1 : 0) });
  return repo.byId(id);
}

/** Money handed over by the customer (dues paid, or an advance). @returns the customer with the new balance */
async function receive(id, body = {}) {
  const customer = repo.byId(id);
  if (!customer) fail(404, 'Customer not found');
  const amount = Number(body.amount);
  if (!isNum(amount) || amount <= 0 || amount > MAX_AMOUNT) fail(400, 'Enter the amount received.');
  const method = clip(body.method, 20).toLowerCase();
  if (!RECEIVE_METHODS.includes(method)) fail(400, 'Choose how it was paid (cash, UPI, card or cheque).');
  const who = await approvals.approver(body.pin, { action: 'account' });
  repo.addLedger({ customerId: id, at: new Date().toISOString(), kind: 'received', amount: -round2(amount), method, note: clip(body.note, 200) || null, byName: signedIn.name(), approvedBy: who.name });
  return repo.byId(id);
}

/** Called while a bill is being closed on account: the customer must exist, be active and stay within their limit. */
function forBill(customerId, owed) {
  const customer = repo.byId(Number(customerId));
  if (!customer || !customer.active) fail(400, 'Choose the customer this bill goes on account for.');
  if (customer.credit_limit !== null && round2(customer.balance + owed) > customer.credit_limit + 0.004) {
    fail(409, `${customer.name} would owe ${round2(customer.balance + owed).toFixed(2)}, over their limit of ${customer.credit_limit.toFixed(2)}.`, { code: 'over_limit' });
  }
  return customer;
}

function addSale(customer, { owed, orderId, invoiceNo, approvedBy }) {
  repo.addLedger({ customerId: customer.id, at: new Date().toISOString(), kind: 'sale', amount: owed, orderId, invoiceNo, byName: signedIn.name(), approvedBy });
}

/** { owed, advances, customers }: what customers owe in all, and the advances held for others. */
function totals() {
  const rows = repo.withBalance();
  return { owed: round2(rows.filter(c => c.balance > 0).reduce((s, c) => s + c.balance, 0)), advances: round2(-rows.filter(c => c.balance < 0).reduce((s, c) => s + c.balance, 0)), customers: rows.length };
}

module.exports = { create, update, receive, forBill, addSale, totals, search: (q) => repo.search(clip(q, 40), 50), byId: repo.byId, ledger: (id) => repo.ledgerOf(id, 200) };
