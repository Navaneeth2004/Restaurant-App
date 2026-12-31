'use strict';
/**
 * Who may approve a cancel, a discount, waived charges or a complimentary bill. An admin may approve anything. A supervisor may approve
 * cancels and waived charges, discounts and credit notes up to the owner's limit, and complimentary bills unless the owner switched that off.
 * The PIN check shares the wrong-PIN lockout of the device.
 */
const ctx = require('../../db/context');
const { fail } = require('../../lib/http');
const rules = require('../catalog/approval-settings');
const pinGuard = require('./pin-guard');

/**
 * @param what  { action: 'cancel' | 'discount' | 'charges' | 'complimentary' | 'remove' | 'credit' | 'account', percent? (of the items for a discount, of the bill for a credit note) } or a list of them
 * @returns { id, name, role } of the person who approved (throws 403 for a wrong PIN, or one that may not approve this)
 */
async function approver(pin, what) {
  const who = pin ? await pinGuard.approverByPin(`dev:${ctx.get().device.id}`, pin) : null;
  if (!who) fail(403, 'Incorrect PIN. An admin or a supervisor must approve this.');
  if (who.role === 'admin') return who;
  const limits = rules.read();
  for (const w of Array.isArray(what) ? what : [what]) {
    if (w.action === 'discount' && w.percent > limits.discountCap) fail(403, `A supervisor can give a discount of up to ${limits.discountCap}%. Ask an admin to approve more.`, { code: 'admin_required' });
    if (w.action === 'credit' && w.percent > limits.discountCap) fail(403, `A supervisor can refund up to ${limits.discountCap}% of a bill. Ask an admin to approve more.`, { code: 'admin_required' });
    if (w.action === 'complimentary' && !limits.complimentary) fail(403, 'Only an admin can make a bill complimentary.', { code: 'admin_required' });
  }
  return who;
}

module.exports = { approver };
