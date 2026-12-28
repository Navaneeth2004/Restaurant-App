'use strict';
/** Suite: bill styles (block designs by root; free / locked / hidden by price, subscription and restaurant rules) */
const sharp = require('sharp');
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[bill styles]');
  const R = new Client(base);
  await t.rootLogin(R);
  const anon = new Client(base);
  const X = await makeRestaurant(t, R, '28');
  const A = X.A;
  const design = (blocks, page = {}) => ({ v: 2, paper: '80mm', page: { font: 'serif', size: 13, accent: '#0EA5E9', ...page }, blocks });
  const core = [{ type: 'restaurant', align: 'left' }, { type: 'items', labels: { item: 'Dish' } }, { type: 'totals', labels: { grand: 'Amount due' } }, { type: 'text', text: '{{footer}}' }];
  const names = (res) => res.data.map(s => `${s.slug}:${s.state}`);
  const fileForm = (buf, type, name) => { const fd = new FormData(); fd.append('image', new Blob([buf], { type }), name); return fd; };

  r = await R.post('/api/root/bill-styles', { name: 'Classic', price: 99, spec: design(core) });
  const made = r.data.spec;
  check('root creates a paid block design; blanks get the standard wording and every block gets an id',
    r.status === 201 && r.data.slug === 'classic' && made.v === 2 && made.page.accent === '#0ea5e9' && made.blocks.every(b => b.id)
    && made.blocks.find(b => b.type === 'items').labels.item === 'Dish' && made.blocks.find(b => b.type === 'items').labels.qty === 'Qty', r);
  r = await R.post('/api/root/bill-styles', { name: 'Old', price: 0, spec: { paper: '58mm', font: 'mono', size: 12, align: 'center', logo: true, divider: 'dashed', header: 'band', accent: '#f97316', labels: { grand: 'Pay' } } });
  check('an old-format style is converted to blocks', r.status === 201 && r.data.spec.v === 2 && r.data.spec.blocks.some(b => b.type === 'totals' && b.labels.grand === 'Pay'), r);
  await R.del('/api/root/bill-styles/old');

  r = await R.post('/api/root/bill-styles', { name: 'Bad', spec: design(core, { size: 99 }) });
  check('a text size out of range is refused', r.status === 400, r);
  r = await R.post('/api/root/bill-styles', { name: 'Bad', spec: design(core.filter(b => b.type !== 'items')) });
  check('a bill must keep its items block', r.status === 400, r);
  r = await R.post('/api/root/bill-styles', { name: 'Bad', spec: design([...core, { type: 'totals' }]) });
  check('and have only one totals block', r.status === 400, r);
  r = await R.post('/api/root/bill-styles', { name: 'Bad', spec: design([...core, { type: 'script', text: 'x' }]) });
  check('an unknown block type is refused', r.status === 400, r);
  r = await R.post('/api/root/bill-styles', { name: 'Bad', spec: design([...core, { type: 'image', asset: 'a'.repeat(24) }]) });
  check('a picture block needs an uploaded picture', r.status === 400, r);
  r = await R.post('/api/root/bill-styles', { name: 'Hidden totals', spec: design(core.map(b => (b.type === 'totals' ? { ...b, print: 'screen' } : b))) });
  check('the totals cannot be hidden from paper (the print setting is forced to both)', r.status === 201 && r.data.spec.blocks.find(b => b.type === 'totals').print === 'both', r);
  await R.del('/api/root/bill-styles/hidden-totals');

  r = await R.call('POST', '/api/root/bill-assets', fileForm(Buffer.from('just text'), 'text/plain', 'x.txt'));
  check('only pictures can be uploaded', r.status === 400, r);
  r = await R.call('POST', '/api/root/bill-assets', fileForm(Buffer.from('not a picture'), 'image/png', 'x.png'));
  check('a file that is not a picture is refused', r.status === 400, r);
  const png = await sharp({ create: { width: 1800, height: 300, channels: 3, background: { r: 240, g: 90, b: 40 } } }).png().toBuffer();
  r = await R.call('POST', '/api/root/bill-assets', fileForm(png, 'image/png', 'banner.png'));
  const asset = r.data.id;
  check('a picture is uploaded and gets a random id', r.status === 201 && /^[a-f0-9]{24}$/.test(asset), r);
  r = await anon.get(`/api/bill-assets/${asset}`);
  const meta = r.status === 200 ? await sharp(r.data).metadata() : {};
  check('anyone can load it (an <img> needs no login); it was shrunk to WebP', r.status === 200 && meta.format === 'webp' && meta.width <= 1200, meta);
  r = await anon.get('/api/bill-assets/0123456789abcdef01234567');
  check('an unknown picture is a 404', r.status === 404, r);
  r = await R.post('/api/root/bill-styles', { name: 'Banner', price: 0, spec: design([{ type: 'image', asset, width: 80, align: 'center' }, ...core]) });
  check('a design can use the picture', r.status === 201 && r.data.spec.blocks[0].asset === asset, r);

  r = await R.post('/api/root/bill-styles', { name: 'Plain', price: 0, spec: design(core) });
  check('a free style', r.status === 201 && r.data.price === 0, r);
  r = await R.post('/api/root/bill-styles', { name: 'Classic', price: 0, spec: design(core) });
  check('the same name twice is refused', r.status === 409, r);

  r = await A.get('/api/bill-styles');
  check('a restaurant sees the paid style as locked and the free ones as free', names(r).join() === 'classic:locked,banner:free,plain:free', names(r));
  r = await A.put('/api/bill-styles/selected', { slug: 'classic' });
  check('a locked style cannot be picked', r.status === 403 && r.data.code === 'style_locked', r);
  r = await A.get('/api/bill-styles/current');
  check('no style picked: the standard bill', r.status === 200 && r.data === null, r);
  r = await A.put('/api/bill-styles/selected', { slug: 'plain' });
  r = await A.get('/api/bill-styles/current');
  check('a free style can be picked and the bills use it', r.data && r.data.slug === 'plain' && r.data.spec.page.font === 'serif', r.data);

  // parcel bills can use a style of their own
  r = await A.get('/api/bill-styles/choice');
  check('parcel bills follow the main style until a style is picked for them', r.data.main === 'plain' && r.data.parcel === '', r.data);
  r = await A.get('/api/bill-styles/current?for=parcel');
  check('so a parcel bill uses the main style', r.data && r.data.slug === 'plain', r.data);
  r = await A.put('/api/bill-styles/selected', { slug: 'banner', for: 'parcel' });
  r = await A.get('/api/bill-styles/current?for=parcel');
  check('a parcel style is used for parcel bills only', r.data && r.data.slug === 'banner', r.data);
  r = await A.get('/api/bill-styles/current');
  check('and dine-in bills keep the main style', r.data && r.data.slug === 'plain', r.data);
  r = await A.put('/api/bill-styles/selected', { slug: '_standard', for: 'parcel' });
  r = await A.get('/api/bill-styles/current?for=parcel');
  check('parcel bills can use the standard bill while dine-in uses a style', r.status === 200 && r.data === null, r);
  r = await A.put('/api/bill-styles/selected', { slug: 'classic', for: 'parcel' });
  check('a locked style cannot be picked for parcels either', r.status === 403 && r.data.code === 'style_locked', r);
  r = await A.put('/api/bill-styles/selected', { slug: 'nope', for: 'parcel' });
  check('an unknown style cannot be picked for parcels', r.status === 404, r);
  r = await A.put('/api/bill-styles/selected', { slug: '', for: 'parcel' });
  r = await A.get('/api/bill-styles/choice');
  check('an empty choice puts parcels back on the main style', r.data.parcel === '', r.data);

  r = await R.put('/api/root/bill-styles/classic/rules', { rules: [{ target: 'plan:nope', mode: 'free' }] });
  check('a rule for an unknown subscription is refused', r.status === 400, r);
  r = await R.put('/api/root/bill-styles/classic/rules', { rules: [{ target: 'plan:trial', mode: 'free' }] });
  r = await A.put('/api/bill-styles/selected', { slug: 'classic' });
  check('free for a subscription: its restaurants can pick it', r.status === 200, r);
  r = await R.put('/api/root/bill-styles/classic/rules', { rules: [{ target: 'plan:trial', mode: 'free' }, { target: `rest:${X.id}`, mode: 'hidden' }] });
  r = await A.get('/api/bill-styles');
  check('a rule for the restaurant beats the one for its subscription: hidden', names(r).join() === 'banner:free,plain:free', names(r));
  r = await A.get('/api/bill-styles/current');
  check('a style the restaurant lost is never printed', r.data === null, r.data);

  r = await R.put('/api/root/bill-styles/classic/rules', { rules: [] });
  r = await R.put('/api/root/bill-styles/_all/rules', { rules: [{ target: 'plan:trial', mode: 'free' }] });
  r = await A.get('/api/bill-styles');
  check('"every style free" for a subscription', names(r).join() === 'classic:free,banner:free,plain:free', names(r));

  r = await R.put('/api/root/bill-styles/classic', { name: 'Classic', price: 99, published: false, spec: design(core) });
  r = await A.get('/api/bill-styles');
  check('an unpublished style is hidden from everyone', names(r).join() === 'banner:free,plain:free', names(r));

  await R.put('/api/root/features/bills.styles', { off: true, notify: false });
  r = await A.get('/api/bill-styles');
  check('root can switch the whole feature off', r.status === 403 && r.data.code === 'feature_disabled', r);
  await R.put('/api/root/features/bills.styles', { off: false, notify: false });

  r = await R.del('/api/root/bill-styles/plain');
  check('root deletes a style', r.status === 200, r);
  r = await A.get('/api/bill-styles/current');
  check('a restaurant using a deleted style falls back to the standard bill', r.status === 200 && r.data === null, r);
  r = await anon.get(`/api/bill-assets/${asset}`);
  check('a picture used by a design is kept when another style is deleted', r.status === 200, r.status);

  // ---- bundled fonts, the blocks that print the restaurant's own details, and the Bill details settings
  const rich = [...core, { type: 'upi', size: 150 }, { type: 'review' }, { type: 'social' }, { type: 'offer' }, { type: 'business' }, { type: 'token' }];
  r = await R.post('/api/root/bill-styles', { name: 'Rich', price: 0, spec: design(rich, { font: 'plex-mono' }) });
  const kinds = r.status === 201 ? r.data.spec.blocks.map(b => b.type).join() : '';
  check('a style can use a bundled font and the payment, review, social, offer, business and token blocks',
    r.status === 201 && r.data.spec.page.font === 'plex-mono' && kinds.endsWith('upi,review,social,offer,business,token'), r);
  const got = (type) => r.data.spec.blocks.find(b => b.type === type);
  check('blanks get the standard wording; the token shows what was chosen',
    got('upi').caption === 'Scan to pay' && got('review').caption === 'Rate us on Google' && got('offer').boxed === true && got('token').label === 'TOKEN' && got('token').size === 48 && got('token').only === undefined, r.data);
  await R.del('/api/root/bill-styles/rich');
  r = await R.post('/api/root/bill-styles', { name: 'Bad', spec: design(core, { font: 'comic-neue' }) });
  check('a font that is not bundled is refused', r.status === 400, r);
  r = await R.post('/api/root/bill-styles', { name: 'Bad', spec: design([...core, { type: 'upi', size: 9 }]) });
  check('a QR that is too small to scan is refused', r.status === 400, r);

  const detail = { upi_id: 'cafe@okhdfc', upi_name: 'Cafe Subash', review_url: 'https://g.page/r/abc123/review', social_handles: '@subash_kitchen\n+91 98765 43210', offer_text: '10% off your next visit', offer_days: '30', fssai: '12345678901234' };
  r = await A.put('/api/settings', detail);
  check('an admin saves the bill details', r.status === 200, r);
  r = await A.get('/api/settings');
  check('and they come back with the settings', r.data.upi_id === 'cafe@okhdfc' && r.data.offer_days === '30' && r.data.social_handles.split('\n').length === 2, r.data);
  for (const [bad, why] of [[{ upi_id: 'not-a-upi-id' }, 'a UPI ID without @bank'], [{ review_url: 'http://g.page/x' }, 'a review link that is not https'],
    [{ review_url: 'javascript:alert(1)' }, 'a script link'], [{ social_handles: 'a\nb\nc\nd\ne' }, 'too many social handles'],
    [{ fssai: '123' }, 'an FSSAI number that is not 14 digits'], [{ offer_days: '0' }, 'an offer valid for 0 days'], [{ offer_text: 'x'.repeat(121) }, 'an offer that is too long']]) {
    r = await A.put('/api/settings', bad);
    check(`${why} is refused`, r.status === 400, r);
  }
  r = await A.put('/api/settings', { upi_id: '', review_url: '', offer_days: '' });
  check('a detail can be cleared again', r.status === 200, r);
};