'use strict';
/** Suite: Leak Guard (the owner chooses which bill events alert them; an email follows) */
const { makeRestaurant } = require('../helpers');
const leak = require('../../src/services/orders/leak-guard');

module.exports = async (t) => {
  const { base, check, Client, mailer } = t;
  let r;

  console.log('\n[leak guard]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '57');
  const A = X.A;
  const [a] = (await A.get('/api/menu')).data;
  const sent = () => mailer.outbox.filter(m => /Leak Guard/.test(m.subject) && m.to === X.email);
  const sell = async (table, close = {}) => {
    const o = (await A.post('/api/orders', { table_id: table, items: [{ menu_item_id: a.id, name: a.name, price: a.price, quantity: 4, note: '' }] })).data;
    await A.patch(`/api/orders/${o.id}/close`, { payment_method: 'cash', order_ids: [o.id], ...close });
    return o;
  };

  r = await A.put('/api/settings', { leak_short_amount: 'lots' });
  check('leak guard: a bad amount is refused', r.status === 400, r);
  r = await A.put('/api/settings', { leak_discount_amount: '-3' });
  check('leak guard: a negative amount is refused', r.status === 400, r);

  await sell('T1', { amount_paid: 1 });
  leak.flush(X.id);
  check('leak guard: nothing is sent while it is off', sent().length === 0, mailer.outbox);

  r = await A.put('/api/settings', { leak_alerts: 'true', leak_short_amount: '1', leak_email: 'true' });
  check('leak guard: the owner turns it on', r.status === 200, r);
  await sell('T2', { amount_paid: 1 });
  leak.flush(X.id);
  check('leak guard: a short payment is mailed to the owner', sent().length === 1 && /short/.test(sent()[0].text), sent());

  r = await A.put('/api/settings', { leak_short_amount: '' });
  await sell('T3', { amount_paid: 1 });
  leak.flush(X.id);
  check('leak guard: an amount left empty means never', sent().length === 1, sent());

  r = await A.put('/api/settings', { leak_short_amount: '1', leak_email: 'false' });
  await sell('T4', { amount_paid: 1 });
  leak.flush(X.id);
  check('leak guard: with email off nothing is mailed', sent().length === 1, sent());

  r = await A.put('/api/settings', { leak_email: 'true', leak_short_amount: '100000' });
  await sell('T1', { amount_paid: 1 });
  leak.flush(X.id);
  check('leak guard: a shortfall under the chosen amount does not alert', sent().length === 1, sent());
};
