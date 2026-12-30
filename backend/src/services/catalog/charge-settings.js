'use strict';
/**
 * The restaurant's own bill charges (packing, service, delivery ...), kept in the setting `bill_charges` as JSON:
 * [{ key, label, type: 'percent'|'fixed', value, applies: 'all'|'dine_in'|'parcel' }]. They are added to every matching bill (before tax,
 * taxed like the items); only an admin can waive them on a bill.
 */
const { fail } = require('../../lib/http');
const { clip, isNum } = require('../../lib/input');

const MAX_CHARGES = 6;
const MAX_VALUE = 100000;

function clean(accepted) {
  if (!('bill_charges' in accepted)) return;
  let list;
  try { list = JSON.parse(accepted.bill_charges || '[]'); } catch (_) { return fail(400, 'The bill charges are not valid.'); }
  if (!Array.isArray(list) || list.length > MAX_CHARGES) fail(400, `At most ${MAX_CHARGES} bill charges.`);
  const out = list.map((c, i) => {
    const label = clip(c && c.label, 30);
    const type = c && c.type;
    const value = Number(c && c.value);
    if (!label) fail(400, 'Every charge needs a name (for example Packing).');
    if (!['percent', 'fixed'].includes(type)) fail(400, `Choose percent or fixed for "${label}".`);
    if (!isNum(value) || value < 0 || value > (type === 'percent' ? 100 : MAX_VALUE)) fail(400, `The amount of "${label}" is not valid.`);
    const applies = ['all', 'dine_in', 'parcel'].includes(c.applies) ? c.applies : 'all';
    return { key: `c${i + 1}`, label, type, value: Math.round(value * 100) / 100, applies };
  });
  accepted.bill_charges = JSON.stringify(out);
}

module.exports = { clean };
