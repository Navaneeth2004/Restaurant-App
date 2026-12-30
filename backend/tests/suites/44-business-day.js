'use strict';
/** Suite: the business day ("day starts at 04:00"): reports file a 01:00 bill under the day before, GST/revenue exports keep calendar days */
const ctx = require('../../src/db/context');
const local = require('../../src/lib/local-time');
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[business day]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '44');
  const A = X.A;

  r = await A.put('/api/settings', { day_start_min: '900' });
  check('a start later than 12:00 is refused', r.status === 400, r);
  r = await A.put('/api/settings', { day_start_min: 'abc' });
  check('a start that is not a number is refused', r.status === 400, r);

  // pick a time zone in which it is 01:00 right now, so the business day (starting 04:00) is still "yesterday"
  const utcMin = new Date().getUTCHours() * 60 + new Date().getUTCMinutes();
  let tz = (60 - utcMin + 1440) % 1440;
  if (tz > 840) tz -= 1440;
  r = await A.put('/api/settings', { tz_offset_min: String(tz), day_start_min: '240' });
  check('setting the day start works', r.status === 200, r);

  const days = ctx.run({ restaurantId: X.id }, () => ({ calendar: local.localToday(tz), business: local.localToday(local.businessOffset(tz)) }));
  check('at 01:00 the business day is the calendar day before', days.business === local.addDaysStr(days.calendar, -1), days);
  check('real clock times are not shifted', ctx.run({ restaurantId: X.id }, () => local.businessOffset(330)) === 90);

  const [item] = (await A.get('/api/menu')).data;
  const sale = (await A.post('/api/orders', { table_id: 'T1', items: [{ menu_item_id: item.id, name: item.name, price: item.price, quantity: 1, note: '' }] })).data;
  await A.patch(`/api/orders/${sale.id}/deliver`);
  await A.patch(`/api/orders/${sale.id}/close`, { payment_method: 'cash' });

  const q = (day) => `from=${day}&to=${day}&tz_offset_min=${tz}`;
  r = await A.get(`/api/reports/history?${q(days.business)}`);
  check('History for the business day holds the 01:00 bill', r.status === 200 && r.data.some(o => o.id === sale.id), r.data);
  r = await A.get(`/api/reports/history?${q(days.calendar)}`);
  check('and the calendar day does not', r.status === 200 && !r.data.some(o => o.id === sale.id), r.data);
  r = await A.get(`/api/reports/today?tz_offset_min=${tz}`);
  check('the dashboard "today" counts it', r.status === 200 && r.data.revenue > 0, r.data);

  r = await A.get(`/api/export/revenue?${q(days.calendar)}`);
  check('the revenue export keeps calendar days', r.status === 200 && r.data.orders.length === 1, r.data);
  r = await A.get(`/api/export/revenue?${q(days.business)}`);
  check('so the business day has nothing in it there', r.status === 200 && r.data.orders.length === 0, r.data);
};
