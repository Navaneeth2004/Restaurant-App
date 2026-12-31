'use strict';
/**
 * Where the invoice numbers continue from. A restaurant that moves over from another system keeps its numbering: it sets the number
 * the NEXT bill gets. It can only go up (an invoice number is never used twice); skipping numbers is fine.
 */
const { fail } = require('../../lib/http');
const orders = require('../../repositories/orders/orders.repo');

const MAX = 99999999;

/** @returns { last, next }: the highest number issued so far (0 = none yet) and the number the next bill gets */
const state = () => { const last = orders.invoiceHigh(); return { last, next: last + 1 }; };

function setNext(raw) {
  const next = Number(raw);
  if (!Number.isInteger(next) || next < 1 || next > MAX) fail(400, `Enter a whole number from 1 to ${MAX}.`);
  const { last } = state();
  if (next <= last) fail(409, `Invoice numbers only go up. The last one issued is ${last}, so the next can be ${last + 1} or more.`);
  orders.raiseInvoiceSeq(next - 1);
  return state();
}

module.exports = { state, setNext };
