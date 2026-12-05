'use strict';
/** Suite: bill styles (root designs, restaurants pick; free / locked / hidden by price, subscription and restaurant rules) */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[bill styles]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '28');
  const A = X.A;
  const spec = { paper: '80mm', font: 'serif', size: 13, align: 'left', logo: false, divider: 'solid', header: 'plain', accent: '#0EA5E9', labels: { item: 'Dish', grand: 'Amount due' } };
  const names = (res) => res.data.map(s => `${s.slug}:${s.state}`);

  r = await R.post('/api/root/bill-styles', { name: 'Classic', price: 99, spec });
  check('root creates a paid style; blank labels get the standard wording', r.status === 201 && r.data.slug === 'classic'
    && r.data.spec.labels.item === 'Dish' && r.data.spec.labels.qty === 'Qty' && r.data.spec.accent === '#0ea5e9', r);
  r = await R.post('/api/root/bill-styles', { name: 'Bad', spec: { ...spec, size: 99 } });
  check('a text size out of range is refused', r.status === 400, r);
  r = await R.post('/api/root/bill-styles', { name: 'Bad', spec: { ...spec, paper: '1m' } });
  check('an unknown paper is refused', r.status === 400, r);
  r = await R.post('/api/root/bill-styles', { name: 'Classic', price: 0, spec });
  check('the same name twice is refused', r.status === 409, r);
  r = await R.post('/api/root/bill-styles', { name: 'Plain', price: 0, spec });
  check('a free style', r.status === 201 && r.data.price === 0, r);

  r = await A.get('/api/bill-styles');
  check('a restaurant sees the paid style as locked and the free one as free', names(r).join() === 'classic:locked,plain:free', names(r));
  r = await A.put('/api/bill-styles/selected', { slug: 'classic' });
  check('a locked style cannot be picked', r.status === 403 && r.data.code === 'style_locked', r);
  r = await A.get('/api/bill-styles/current');
  check('no style picked: the standard bill', r.status === 200 && r.data === null, r);
  r = await A.put('/api/bill-styles/selected', { slug: 'plain' });
  check('a free style can be picked', r.status === 200, r);
  r = await A.get('/api/bill-styles/current');
  check('bills now use it', r.data && r.data.slug === 'plain' && r.data.spec.font === 'serif', r.data);

  r = await R.put('/api/root/bill-styles/classic/rules', { rules: [{ target: 'plan:nope', mode: 'free' }] });
  check('a rule for an unknown subscription is refused', r.status === 400, r);
  r = await R.put('/api/root/bill-styles/classic/rules', { rules: [{ target: 'plan:trial', mode: 'free' }] });
  check('free for a subscription', r.status === 200 && r.data.styles.find(s => s.slug === 'classic').rules.length === 1, r);
  r = await A.put('/api/bill-styles/selected', { slug: 'classic' });
  check('so its restaurants can pick it', r.status === 200, r);

  r = await R.put('/api/root/bill-styles/classic/rules', { rules: [{ target: 'plan:trial', mode: 'free' }, { target: `rest:${X.id}`, mode: 'hidden' }] });
  r = await A.get('/api/bill-styles');
  check('a rule for the restaurant beats the one for its subscription: hidden', names(r).join() === 'plain:free', names(r));
  r = await A.get('/api/bill-styles/current');
  check('a style the restaurant lost is never printed', r.data === null, r.data);

  r = await R.put('/api/root/bill-styles/classic/rules', { rules: [] });
  r = await R.put('/api/root/bill-styles/_all/rules', { rules: [{ target: 'plan:trial', mode: 'free' }] });
  check('"every style free" for a subscription', r.status === 200 && r.data.global_rules.length === 1, r);
  r = await A.get('/api/bill-styles');
  check('so the paid style is free for it', names(r).join() === 'classic:free,plain:free', names(r));

  r = await R.put('/api/root/bill-styles/classic', { name: 'Classic', price: 99, published: false, spec });
  r = await A.get('/api/bill-styles');
  check('an unpublished style is hidden from everyone', names(r).join() === 'plain:free', names(r));

  await R.put('/api/root/features/bills.styles', { off: true, notify: false });
  r = await A.get('/api/bill-styles');
  check('root can switch the whole feature off', r.status === 403 && r.data.code === 'feature_disabled', r);
  await R.put('/api/root/features/bills.styles', { off: false, notify: false });

  r = await R.del('/api/root/bill-styles/plain');
  check('root deletes a style', r.status === 200, r);
  r = await A.get('/api/bill-styles/current');
  check('a restaurant using a deleted style falls back to the standard bill', r.status === 200 && r.data === null, r);
};
