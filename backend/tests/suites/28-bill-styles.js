'use strict';
/** Suite: bill styles (a restaurant's own block designs, picked for bills; root only switches the screen on or off) */
const AdmZip = require('adm-zip');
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
  const Y = await makeRestaurant(t, R, '33');
  const A = X.A;
  const design = (blocks, page = {}) => ({ v: 2, paper: '80mm', page: { font: 'serif', size: 13, accent: '#0EA5E9', ...page }, blocks });
  const core = [{ type: 'restaurant', align: 'left' }, { type: 'items', labels: { item: 'Dish' } }, { type: 'totals', labels: { grand: 'Amount due' } }, { type: 'text', text: '{{footer}}' }];
  const names = (res) => res.data.filter(s => !s.builtin).map(s => s.slug);
  const fileForm = (buf, type, name, field = 'image') => { const fd = new FormData(); fd.append(field, new Blob([buf], { type }), name); return fd; };

  r = await R.post('/api/root/bill-styles', { name: 'Root style', spec: design(core) });
  check('root can no longer create styles', r.status === 404, r.status);
  r = await anon.post('/api/bill-styles', { name: 'Anon', spec: design(core) });
  check('nobody without a login can', r.status === 401 || r.status === 403, r.status);

  r = await A.post('/api/bill-styles', { name: 'Classic', spec: design(core) });
  const made = r.data.spec;
  check('the admin creates a block design; blanks get the standard wording and every block gets an id',
    r.status === 201 && r.data.slug === 'classic' && made.v === 2 && made.page.accent === '#0ea5e9' && made.blocks.every(b => b.id)
    && made.blocks.find(b => b.type === 'items').labels.item === 'Dish' && made.blocks.find(b => b.type === 'items').labels.qty === 'Qty', r);
  r = await A.post('/api/bill-styles', { name: 'Old', spec: { paper: '58mm', font: 'mono', size: 12, align: 'center', logo: true, divider: 'dashed', header: 'band', accent: '#f97316', labels: { grand: 'Pay' } } });
  check('an old-format style is converted to blocks', r.status === 201 && r.data.spec.v === 2 && r.data.spec.blocks.some(b => b.type === 'totals' && b.labels.grand === 'Pay'), r);
  await A.del('/api/bill-styles/old');

  r = await A.post('/api/bill-styles', { name: 'Bad', spec: design(core, { size: 99 }) });
  check('a text size out of range is refused', r.status === 400, r);
  r = await A.post('/api/bill-styles', { name: 'Bad', spec: design(core.filter(b => b.type !== 'items')) });
  check('a bill must keep its items block', r.status === 400, r);
  r = await A.post('/api/bill-styles', { name: 'Bad', spec: design([...core, { type: 'totals' }]) });
  check('and have only one totals block', r.status === 400, r);
  r = await A.post('/api/bill-styles', { name: 'Bad', spec: design([...core, { type: 'script', text: 'x' }]) });
  check('an unknown block type is refused', r.status === 400, r);
  r = await A.post('/api/bill-styles', { name: 'Bad', spec: design([...core, { type: 'image', asset: 'a'.repeat(24) }]) });
  check('a picture block needs an uploaded picture', r.status === 400, r);
  r = await A.post('/api/bill-styles', { name: 'Hidden totals', spec: design(core.map(b => (b.type === 'totals' ? { ...b, print: 'screen' } : b))) });
  check('the totals cannot be hidden from paper (the print setting is forced to both)', r.status === 201 && r.data.spec.blocks.find(b => b.type === 'totals').print === 'both', r);
  await A.del('/api/bill-styles/hidden-totals');

  r = await A.call('POST', '/api/bill-assets', fileForm(Buffer.from('just text'), 'text/plain', 'x.txt'));
  check('only pictures can be uploaded', r.status === 400, r);
  r = await A.call('POST', '/api/bill-assets', fileForm(Buffer.from('not a picture'), 'image/png', 'x.png'));
  check('a file that is not a picture is refused', r.status === 400, r);
  const png = await sharp({ create: { width: 1800, height: 300, channels: 3, background: { r: 240, g: 90, b: 40 } } }).png().toBuffer();
  r = await A.call('POST', '/api/bill-assets', fileForm(png, 'image/png', 'banner.png'));
  const asset = r.data.id;
  check('a picture is uploaded and gets a random id', r.status === 201 && /^[a-f0-9]{24}$/.test(asset), r);
  r = await A.get(`/api/bill-assets/${asset}`);
  const meta = r.status === 200 ? await sharp(r.data).metadata() : {};
  check('staff load it as an <img>; it was shrunk to WebP', r.status === 200 && meta.format === 'webp' && meta.width <= 1200, meta);
  r = await anon.get(`/api/bill-assets/${asset}`);
  check('but it is no longer public', r.status !== 200, r.status);
  r = await Y.A.get(`/api/bill-assets/${asset}`);
  check('and another restaurant cannot load it', r.status === 404, r.status);
  r = await A.get('/api/bill-assets/0123456789abcdef01234567');
  check('an unknown picture is a 404', r.status === 404, r);
  r = await Y.A.post('/api/bill-styles', { name: 'Steal', spec: design([{ type: 'image', asset }, ...core]) });
  check('another restaurant cannot use it in a design', r.status === 400, r);
  r = await A.post('/api/bill-styles', { name: 'Banner', spec: design([{ type: 'image', asset, width: 80, align: 'center' }, ...core]) });
  check('a design can use the picture', r.status === 201 && r.data.spec.blocks[0].asset === asset, r);

  r = await A.post('/api/bill-styles', { name: 'Plain', spec: design(core) });
  check('another style', r.status === 201, r);
  r = await A.post('/api/bill-styles', { name: 'Classic', spec: design(core) });
  check('the same name twice is refused', r.status === 409, r);
  r = await Y.A.get('/api/bill-styles');
  check('styles are the restaurant\'s own: another restaurant sees none', r.status === 200 && r.data.filter(s => !s.builtin).length === 0, r.data);
  r = await A.get('/api/bill-styles');
  check('the admin sees its styles', names(r).join() === 'classic,banner,plain', names(r));

  r = await A.get('/api/bill-styles');
  const ready = r.data.filter(s => s.builtin);
  check('every restaurant has the ready-made styles: pay by QR and parcel token',
    ready.map(s => s.slug).join() === '_pay-by-qr,_parcel-token' && ready[0].spec.blocks.some(b => b.type === 'upi') && ready[1].spec.blocks[0].type === 'token', ready.map(s => s.slug));
  r = await A.put('/api/bill-styles/_pay-by-qr', { name: 'Mine', spec: design(core) });
  check('a ready-made style cannot be edited', r.status === 404, r.status);
  r = await A.del('/api/bill-styles/_parcel-token');
  check('or deleted', r.status === 404, r.status);
  r = await A.get('/api/bill-styles/current');
  check('no style picked: the standard bill', r.status === 200 && r.data === null, r);
  r = await A.put('/api/bill-styles/selected', { slug: 'plain' });
  r = await A.get('/api/bill-styles/current');
  check('a style can be picked and the bills use it', r.data && r.data.slug === 'plain' && r.data.spec.page.font === 'serif', r.data);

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
  r = await A.put('/api/bill-styles/selected', { slug: 'nope', for: 'parcel' });
  check('an unknown style cannot be picked for parcels', r.status === 404, r);
  r = await A.put('/api/bill-styles/selected', { slug: '', for: 'parcel' });
  r = await A.get('/api/bill-styles/choice');
  check('an empty choice puts parcels back on the main style', r.data.parcel === '', r.data);
  r = await A.put('/api/bill-styles/selected', { slug: '_parcel-token', for: 'parcel' });
  r = await A.get('/api/bill-styles/current?for=parcel');
  check('a ready-made style can be picked for parcel bills', r.data && r.data.slug === '_parcel-token' && r.data.spec.blocks[0].type === 'token', r.data);
  await A.put('/api/bill-styles/selected', { slug: '', for: 'parcel' });
  r = await Y.A.put('/api/bill-styles/selected', { slug: 'plain' });
  check('a restaurant cannot pick another restaurant\'s style', r.status === 404, r);

  r = await A.put('/api/bill-styles/classic', { name: 'Classic 2', description: 'New', spec: design(core, { font: 'mono' }) });
  check('the admin edits a style', r.status === 200 && r.data.spec.page.font === 'mono' && r.data.name === 'Classic 2', r);

  await R.put('/api/root/features/bills.styles', { off: true, notify: false });
  r = await A.get('/api/bill-styles');
  check('root can switch the screen off', r.status === 403 && r.data.code === 'feature_disabled', r);
  r = await A.get(`/api/bill-assets/${asset}`);
  check('and the pictures with it', r.status === 403, r.status);
  await R.put('/api/root/features/bills.styles', { off: false, notify: false });

  r = await A.del('/api/bill-styles/plain');
  check('the admin deletes a style', r.status === 200, r);
  r = await A.get('/api/bill-styles/current');
  check('bills that used a deleted style fall back to the standard bill', r.status === 200 && r.data === null, r);
  r = await A.get('/api/bill-styles/choice');
  check('and the choice is forgotten', r.data.main === '', r.data);
  r = await A.get(`/api/bill-assets/${asset}`);
  check('a picture used by a design is kept when another style is deleted', r.status === 200, r.status);

  // ---- export and import by the restaurant
  r = await A.get('/api/export/bill-styles');
  const archive = new AdmZip(r.data);
  const listed = JSON.parse(archive.readAsText('bill-styles.json'));
  check('the export holds the designs and the pictures they use', r.status === 200 && listed.styles.map(s => s.name).join() === 'Classic 2,Banner'
    && archive.getEntries().some(e => e.entryName === `bill-assets/${asset}.webp`), listed.styles.map(s => s.name));
  const zipFile = (buf) => fileForm(buf, 'application/zip', 'styles.zip', 'stylezip');
  r = await A.call('POST', '/api/export/bill-styles/import', zipFile(r.data));
  check('importing into the same restaurant renames what clashes and changes nothing existing', r.status === 200 && r.data.added === 2 && r.data.renamed === 2 && r.data.skipped.length === 0, r.data);
  r = await A.get('/api/bill-styles');
  check('as "Classic 2 2" and "Banner 2"', names(r).sort().join() === 'banner,banner-2,classic,classic-2-2', names(r));
  r = await Y.A.call('POST', '/api/export/bill-styles/import', zipFile(archive.toBuffer()));
  check('another restaurant imports them', r.status === 200 && r.data.added === 2 && r.data.renamed === 0, r.data);
  r = await Y.A.get('/api/bill-styles');
  const copied = r.data.find(s => s.slug === 'banner').spec.blocks[0].asset;
  check('with the picture stored again under its own id', copied !== asset && /^[a-f0-9]{24}$/.test(copied), copied);
  r = await Y.A.get(`/api/bill-assets/${copied}`);
  check('which that restaurant can load', r.status === 200, r.status);
  r = await Y.A.call('POST', '/api/export/bill-styles/import', zipFile(Buffer.from('not a zip')));
  check('a file that is not a bill styles zip is refused', r.status === 400, r);
  const broken = new AdmZip();
  broken.addFile('bill-styles.json', Buffer.from(JSON.stringify({ format: 'pos-bill-styles', version: 1, styles: [{ name: 'Broken', spec: { v: 2, blocks: [{ type: 'items' }] } }] })));
  r = await Y.A.call('POST', '/api/export/bill-styles/import', zipFile(broken.toBuffer()));
  check('a design that is not valid is skipped with the reason', r.status === 200 && r.data.added === 0 && r.data.skipped.length === 1 && /Broken/.test(r.data.skipped[0]), r.data);

  // ---- factory reset deletes the styles and the choice
  await A.put('/api/bill-styles/selected', { slug: 'banner' });
  r = await A.post('/api/reset', { confirm: 'RESET EVERYTHING' });
  check('factory reset works', r.status === 200, r);
  await A.post('/api/staff/verify', { pin: X.pin });
  r = await A.get('/api/bill-styles');
  check('and it deletes every style of its own', r.status === 200 && r.data.filter(s => !s.builtin).length === 0, r.data);
  r = await A.get('/api/bill-styles/choice');
  check('and the choice', r.data.main === '' && r.data.parcel === '', r.data);
  r = await A.get(`/api/bill-assets/${asset}`);
  check('and the pictures', r.status === 404, r.status);

  // ---- bundled fonts, the blocks that print the restaurant's own details, and the Bill details settings
  const rich = [...core, { type: 'upi', size: 150 }, { type: 'review' }, { type: 'social' }, { type: 'offer' }, { type: 'business' }, { type: 'token' }];
  r = await A.post('/api/bill-styles', { name: 'Rich', spec: design(rich, { font: 'plex-mono' }) });
  const kinds = r.status === 201 ? r.data.spec.blocks.map(b => b.type).join() : '';
  check('a style can use a bundled font and the payment, review, social, offer, business and token blocks',
    r.status === 201 && r.data.spec.page.font === 'plex-mono' && kinds.endsWith('upi,review,social,offer,business,token'), r);
  const got = (type) => r.data.spec.blocks.find(b => b.type === type);
  check('blanks get the standard wording; the token shows what was chosen',
    got('upi').caption === 'Scan to pay' && got('review').caption === 'Rate us on Google' && got('offer').boxed === true && got('token').label === 'TOKEN' && got('token').size === 48 && got('token').only === undefined, r.data);
  await A.del('/api/bill-styles/rich');
  r = await A.post('/api/bill-styles', { name: 'Bad', spec: design(core, { font: 'comic-neue' }) });
  check('a font that is not bundled is refused', r.status === 400, r);
  r = await A.post('/api/bill-styles', { name: 'Bad', spec: design([...core, { type: 'upi', size: 9 }]) });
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
