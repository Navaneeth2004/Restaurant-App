'use strict';
/**
 * Ready-made bill styles every restaurant has, for owners who do not want to design one. They live in code, not in the
 * restaurant's database: they cannot be edited or deleted (copy one to change it), and a slug starting with "_" can never
 * clash with a style the restaurant makes (those start with a letter or number).
 */
const { cleanSpec } = require('./spec');

const FOOTER = { type: 'text', id: 'foot0001', text: '{{footer}}', align: 'center', size: 11 };
const top = [{ type: 'logo', id: 'logo0001', align: 'center' }, { type: 'restaurant', id: 'name0001', align: 'center' }];
const rule = (id) => ({ type: 'divider', id });
const bill = (blocks) => ({ v: 2, paper: '58mm', page: { font: 'mono', size: 12 }, blocks });

const DEFINITIONS = [
  {
    slug: '_pay-by-qr', name: 'Pay by QR', description: 'The usual bill with a UPI QR code at the bottom: the guest scans it and pays the exact total. Enter your UPI ID under Restaurant → Bill details.',
    spec: bill([...top, { type: 'meta', id: 'meta0001', showInvoice: true }, rule('rule0001'), { type: 'items', id: 'items001' }, { type: 'totals', id: 'total001' },
      rule('rule0002'), { type: 'upi', id: 'upi00001', align: 'center' }, FOOTER]),
  },
  {
    slug: '_parcel-token', name: 'Parcel token', description: 'For parcel bills: a big token number on top so the kitchen and the guest can match the order. Pick it for parcel bills under Restaurant → Bill Style.',
    spec: bill([{ type: 'token', id: 'token001', align: 'center' }, ...top, { type: 'meta', id: 'meta0001', showCustomer: true }, rule('rule0001'),
      { type: 'items', id: 'items001' }, { type: 'totals', id: 'total001' }, rule('rule0002'),
      { type: 'text', id: 'text0001', text: 'Collect your order at the counter', align: 'center', bold: true, size: 12 }, FOOTER]),
  },
];

/** @returns [{ slug, name, description, spec }] with every setting filled in by the same checks a restaurant's own design goes through */
const PRESETS = DEFINITIONS.map(d => ({ ...d, spec: cleanSpec(d.spec) }));

const bySlug = (slug) => PRESETS.find(p => p.slug === slug) || null;

module.exports = { PRESETS, bySlug };
