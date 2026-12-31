'use strict';
/** Suite: Leak Guard alerts reach a phone with the app closed (web push); the email is only the fallback when no phone got it */
const { makeRestaurant } = require('../helpers');
const leak = require('../../src/services/orders/leak-guard');
const push = require('../../src/services/push/push');

module.exports = async (t) => {
  const { base, check, Client, mailer } = t;
  let r;

  console.log('\n[leak guard: phone alerts]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '63');
  const A = X.A;
  const [a] = (await A.get('/api/menu')).data;
  const mails = () => mailer.outbox.filter(m => /Leak Guard/.test(m.subject) && m.to === X.email);
  const short = async (table) => {
    const o = (await A.post('/api/orders', { table_id: table, items: [{ menu_item_id: a.id, name: a.name, price: a.price, quantity: 4, note: '' }] })).data;
    await A.patch(`/api/orders/${o.id}/close`, { payment_method: 'cash', order_ids: [o.id], amount_paid: 1 });
    await new Promise(res => setTimeout(res, 50));
    leak.flush(X.id);
  };
  const sub = (n) => ({ subscription: { endpoint: `https://push.example.test/send/${n}`, keys: { p256dh: 'BPublicKeyForTests', auth: 'authsecret' } } });

  const sent = [];
  let failWith = null;
  push.setSender(async (s, payload) => { if (failWith) throw failWith; sent.push({ endpoint: s.endpoint, payload: JSON.parse(payload) }); });

  await A.put('/api/settings', { leak_alerts: 'true', leak_short_amount: '1', leak_email: 'true' });

  r = await A.get('/api/push/key');
  check('the app can fetch the key it needs to subscribe', r.status === 200 && typeof r.data.key === 'string' && r.data.key.length > 40 && r.data.subscribed === false, r.data);
  const key = r.data.key;
  r = await A.get('/api/push/key');
  check('the key stays the same', r.data.key === key, r.data);
  r = await A.post('/api/push/subscribe', { subscription: { endpoint: 'http://insecure.test/x', keys: { p256dh: 'a', auth: 'b' } } });
  check('an address that is not https is refused', r.status === 400, r);
  r = await A.post('/api/push/subscribe', { subscription: { endpoint: 'https://push.example.test/send/1' } });
  check('a subscription with no keys is refused', r.status === 400, r);

  await short('T1');
  check('with no phone allowed, the email goes out', mails().length === 1 && sent.length === 0, { mails: mails().length, sent: sent.length });

  r = await A.post('/api/push/subscribe', sub(1));
  check('an admin allows alerts on this phone', r.status === 201, r);
  r = await A.get('/api/push/key');
  check('and it shows as on', r.data.subscribed === true, r.data);
  await short('T2');
  check('the alert reaches the phone', sent.length === 1 && /short/.test(sent[0].payload.body) && sent[0].payload.title === 'Leak Guard', sent);
  check('and no email is sent when the phone got it', mails().length === 1, mails().length);

  failWith = Object.assign(new Error('temporary'), { statusCode: 503 });
  await short('T3');
  check('if the push service is down, the email is the fallback', mails().length === 2, mails().length);
  r = await A.get('/api/push/key');
  check('and the phone stays subscribed', r.data.subscribed === true, r.data);

  failWith = Object.assign(new Error('gone'), { statusCode: 410 });
  await short('T4');
  check('a phone that no longer exists is dropped and the email follows', mails().length === 3, mails().length);
  r = await A.get('/api/push/key');
  check('so the list forgets it', r.data.subscribed === false, r.data);

  failWith = null;
  await A.post('/api/push/subscribe', sub(2));
  r = await A.post('/api/push/unsubscribe', { endpoint: 'https://push.example.test/send/2' });
  check('turning it off removes the phone', r.status === 200, r);
  r = await A.get('/api/push/key');
  check('and it shows as off', r.data.subscribed === false, r.data);
};
