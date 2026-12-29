'use strict';
/** A made-up customer bill for the print helper's Test print, drawn by the same bill page as a real bill. It is never stored. */
const settings = require('../../repositories/catalog/settings.repo');
const { round2 } = require('../../lib/money');

const WIDTHS = ['58mm', '80mm'];
const ID = /^sample-(58|80)$/;

const isSampleId = (id) => ID.test(String(id));
const paperOf = (id) => `${ID.exec(String(id))[1]}mm`;
const pick = (paper) => (WIDTHS.includes(paper) ? paper : '80mm');

/** The page the helper opens for the sample, and the paper it is printed on. */
const job = (paper) => { const p = pick(paper); return { page: `/helper-print/sample-${p.slice(0, 2)}`, paper_mm: Number(p.slice(0, 2)), kind: 'bill', ticket: { kind: 'bill', table: 'Sample' } }; };

/** What the bill page needs (the standard bill layout, with this restaurant's own name, address and footer). */
function payload(id) {
  const items = [
    { name: 'Chicken Biryani', price: 220, quantity: 2, note: '' },
    { name: 'Lime Soda', price: 60, quantity: 1, note: 'no sugar' },
  ];
  const taxPercent = Number.parseFloat(settings.get('tax_percent')) || 0;
  const subtotal = round2(items.reduce((s, i) => s + i.price * i.quantity, 0));
  const tax = round2((subtotal * taxPercent) / 100);
  const now = new Date();
  return {
    paper: paperOf(id), spec: null, data: null,
    classic: {
      header: {
        name: settings.get('restaurant_name') || 'Your restaurant', address: settings.get('address') || '', phone: settings.get('phone') || '',
        logoUrl: settings.get('logo_url') || null, tableLabel: 'Table 4 (SAMPLE)',
        dateStr: now.toISOString().slice(0, 10), timeStr: now.toISOString().slice(11, 16),
      },
      items, totals: { subtotal, tax, total: round2(subtotal + tax) }, sym: settings.get('currency_symbol') || '₹', taxPercent,
      footer: settings.get('bill_footer') || 'This is a test print, not a real bill.',
    },
  };
}

module.exports = { isSampleId, job, payload };
