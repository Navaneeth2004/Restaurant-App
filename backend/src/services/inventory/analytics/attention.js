'use strict';
/** The short "needs attention" list at the top: things the owner should look at first. */
const counts = require('../../../repositories/inventory/count-days.repo');
const { localToday } = require('../../../lib/local-time');

const STALE_DAYS = 30;
const PRICE_JUMP_PCT = 10;
const WASTE_PCT = 10;

function build({ stock, changes, waste, stocktakeAt, offset, currency }) {
  const list = [];
  for (const i of stock.filter(s => s.empty)) list.push({ level: 'bad', kind: 'out', ingredient_id: i.id, text: `${i.name} is out of stock` });
  for (const i of stock.filter(s => s.low && !s.empty)) list.push({ level: 'warn', kind: 'low', ingredient_id: i.id, text: `${i.name} is low: ${i.stock} ${i.unit} left` });
  const out = counts.range(localToday(offset), localToday(offset)).filter(d => d.sold_out_at);
  for (const d of out) list.push({ level: 'info', kind: 'sold_out', text: `${d.name || 'An item'} sold out today after ${d.sold} portions` });
  for (const c of changes.filter(x => x.pct >= PRICE_JUMP_PCT)) list.push({ level: 'warn', kind: 'price', ingredient_id: c.id, text: `${c.name} now costs ${currency}${c.to}/${c.unit}, up ${c.pct}% from ${currency}${c.from}` });
  if (waste.pct_of_purchases !== null && waste.pct_of_purchases >= WASTE_PCT) list.push({ level: 'warn', kind: 'waste', text: `Wastage is ${waste.pct_of_purchases}% of what you bought in this period` });
  const stale = stock.filter(s => s.stock > 0 && (!stocktakeAt[s.id] || Date.now() - Date.parse(stocktakeAt[s.id]) > STALE_DAYS * 86400000));
  if (stale.length) list.push({ level: 'info', kind: 'stale', text: `${stale.length} ingredient${stale.length > 1 ? 's have' : ' has'} not been counted in ${STALE_DAYS} days` });
  return list;
}

module.exports = { build };
