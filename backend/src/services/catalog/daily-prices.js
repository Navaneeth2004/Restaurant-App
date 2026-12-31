'use strict';
/** "Today's prices": items whose price changes every day are set once each morning on one screen; an item not set today is flagged. */
const tx = require('../../db/tenant/tx');
const { fail } = require('../../lib/http');
const { isNum, toInt } = require('../../lib/input');
const { round2 } = require('../../lib/money');
const { businessOffset, localDayOf, localToday, parseOffset } = require('../../lib/local-time');
const menu = require('../../repositories/catalog/menu.repo');
const settings = require('../../repositories/catalog/settings.repo');

const MAX_PRICE = 1000000;
const offset = () => businessOffset(parseOffset(settings.get('tz_offset_min')));

/** Adds `price_stale` to every item: true for a daily-price item whose price was not set today. */
function mark(items) {
  const off = offset();
  const today = localToday(off);
  return items.map(i => ({ ...i, price_stale: !!i.daily_price && (!i.price_set_at || localDayOf(i.price_set_at, off) !== today) }));
}

function setFlag(id, flag) {
  if (!menu.rawById(id)) fail(404, 'Menu item not found');
  menu.setDaily(id, flag === true);
}

/** @param prices [{ id, price }] for items marked as daily-price items */
function setPrices(prices) {
  if (!Array.isArray(prices) || !prices.length || prices.length > 500) fail(400, 'Send the prices to set.');
  const now = new Date().toISOString();
  tx(() => {
    for (const p of prices) {
      const id = toInt(p && p.id), item = id === null ? null : menu.rawById(id);
      if (!item) fail(400, 'An item is no longer on the menu.');
      if (!item.daily_price) fail(400, `"${item.name}" is not marked as a daily-price item.`);
      const price = parseFloat(p.price);
      if (!isNum(price) || price < 0 || price > MAX_PRICE) fail(400, `The price of "${item.name}" must be between 0 and ${MAX_PRICE}.`);
      menu.setDailyPrice(id, round2(price), now);
    }
  });
}

module.exports = { mark, setFlag, setPrices };
