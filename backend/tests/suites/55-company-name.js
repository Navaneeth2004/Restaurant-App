'use strict';
/** Suite: platform settings root controls: the company name on notices, and what plans cost and allow. */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[company name and plans]');
  const R = new Client(base);
  await t.rootLogin(R);
  const { A } = await makeRestaurant(t, R, '55');

  r = await A.get('/api/notifications');
  check('company name: "Developer" until root sets one', r.status === 200 && r.data.sender === 'Developer', r.data);

  r = await R.put('/api/root/company-name', { name: '  Acme Software  ' });
  check('company name: root sets it (trimmed)', r.status === 200 && r.data.name === 'Acme Software', r.data);
  r = await A.get('/api/notifications');
  check('company name: restaurants now see it', r.data.sender === 'Acme Software', r.data);

  r = await R.put('/api/root/company-name', { name: 42 });
  check('company name: a non-text name is refused', r.status === 400, r);

  r = await A.put('/api/root/company-name', { name: 'Mine' });
  check('company name: a restaurant cannot change the root setting', r.status === 401 || r.status === 403, r);

  r = await R.put('/api/root/company-name', { name: '' });
  check('company name: empty goes back to "Developer"', r.status === 200 && r.data.name === 'Developer', r.data);

  r = await A.get('/api/auth/subscription');
  const trial = r.data.plans.find(p => p.slug === 'trial');
  check('plans: the trial is free and the built-in plans have no staff or device limit', trial.price_monthly === 0 && r.data.limits.max_staff === undefined && r.data.limits.max_devices === undefined, r.data);

  r = await R.post('/api/root/subscriptions', { name: 'Gold 55', limits: {}, disabled: [], price_monthly: 799.5 });
  check('plans: root types a monthly price', r.status === 201 && r.data.price_monthly === 799.5, r);
  r = await A.get('/api/auth/subscription');
  check('plans: restaurants see that price', r.data.plans.find(p => p.slug === 'gold-55').price_monthly === 799.5, r.data.plans);
  r = await R.post('/api/root/subscriptions', { name: 'Free 55', limits: {}, disabled: [] });
  check('plans: no price means "Contact us" (null)', r.status === 201 && r.data.price_monthly === null, r);
  r = await R.post('/api/root/subscriptions', { name: 'Bad 55', limits: {}, disabled: [], price_monthly: -5 });
  check('plans: a negative price is refused', r.status === 400, r);

  // invoice numbers continue from where the old system stopped, and only ever go up
  const [item] = (await A.get('/api/menu')).data;
  const sell = async (table) => {
    const o = (await A.post('/api/orders', { table_id: table, items: [{ menu_item_id: item.id, name: item.name, price: item.price, quantity: 1, note: '' }] })).data;
    await A.patch(`/api/orders/${o.id}/close`, { payment_method: 'cash' });
    return o.id;
  };
  r = await A.get('/api/settings/invoice-number');
  check('invoice start: nothing issued yet', r.status === 200 && r.data.last === 0 && r.data.next === 1, r.data);
  r = await A.put('/api/settings/invoice-number', { next: 1043 });
  check('invoice start: the next number can be set higher', r.status === 200 && r.data.next === 1043, r);
  const id1 = await sell('T1');
  r = await A.get('/api/reports/history?tz_offset_min=0&limit=1000');
  check('invoice start: the next bill gets that number', r.data.find(o => o.id === id1).invoice_no === 1043, r.data);
  r = await A.put('/api/settings/invoice-number', { next: 500 });
  check('invoice start: it can never go back down', r.status === 409, r);
  r = await A.put('/api/settings/invoice-number', { next: 1044.5 });
  check('invoice start: a whole number is required', r.status === 400, r);
  await sell('T2');
  r = await A.get('/api/settings/invoice-number');
  check('invoice start: numbering carries on after it', r.data.last === 1044 && r.data.next === 1045 && id1, r.data);
};
