'use strict';
/** Suite: /root/me answers "nobody" instead of a 401; the import preview says what an import would do and changes nothing */
module.exports = async (t) => {
  const { base, check, Client, ROOT } = t;
  let r;

  console.log('\n[root me + import preview]');
  const anon = new Client(base);
  r = await anon.get('/api/root/me');
  check('/root/me without a session is 200 with no email', r.status === 200 && r.data.email === null, r);
  r = await anon.get('/api/root/overview');
  check('every other root route still needs the login', r.status === 401, r);

  const R = new Client(base);
  await t.rootLogin(R);
  r = await R.get('/api/root/me');
  check('/root/me with a session names the root user', r.status === 200 && r.data.email === ROOT.email, r);

  r = await R.post('/api/root/export', { password: ROOT.password, tenants: true, passphrase: 'correct horse' });
  const file = r.data;
  const preview = (fields, buf = file) => {
    const fd = new FormData();
    fd.append('file', new Blob([buf]), 'x.zip.enc');
    for (const [k, v] of Object.entries(fields)) fd.append(k, v);
    return R.call('POST', '/api/root/import/preview', fd);
  };

  r = await preview({ password: 'wrong', passphrase: 'correct horse' });
  check('the preview needs the root password', r.status === 403, r);
  r = await preview({ password: ROOT.password });
  check('an encrypted file needs its passphrase', r.status === 400, r);
  r = await preview({ password: ROOT.password }, Buffer.from('hello'));
  check('a file that is not an export is refused', r.status === 400, r);

  r = await preview({ password: ROOT.password, passphrase: 'correct horse' });
  const d = r.data;
  check('onto the same server everything already exists: nothing to add, all kept',
    r.status === 200 && d.restaurants.in_file >= 1 && d.restaurants.add === 0 && d.restaurants.skip === d.restaurants.in_file
      && d.owners.add === 0 && d.subscriptions.add === 0 && d.includes.tenants === true, d);
  check('the restaurant list says which ones carry data', d.restaurant_list.length === d.restaurants.in_file
    && d.restaurant_list.every(x => x.status === 'exists' && x.with_data === true), d.restaurant_list);
  r = await preview({ password: ROOT.password, passphrase: 'correct horse' });
  check('a preview changes nothing (same answer twice)', JSON.stringify(r.data) === JSON.stringify(d), r.data);
};
