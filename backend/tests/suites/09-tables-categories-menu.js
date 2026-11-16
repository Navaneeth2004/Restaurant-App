'use strict';
/** Suite: tables, categories, menu */
const sharp = require('sharp');

const picture = (width, height) => sharp({ create: { width, height, channels: 3, background: { r: 200, g: 40, b: 40 } } }).png().toBuffer();
const upload = (name, catId, blob, file) => {
  const fd = new FormData();
  fd.append('name', name); fd.append('price', '4.5'); fd.append('category_id', String(catId));
  fd.append('image', blob, file);
  return fd;
};

module.exports = async (t) => {
  const { A, anon, check, fs, path, DATA } = t;
  let r;

  console.log('\n[tables, categories, menu]');
  r = await A.del('/api/tables/T3');
  check('delete table with history -> archived (not an error)', r.status === 200, r);
  r = await A.get('/api/tables');
  check('archived table hidden', !r.data.some(t => t.id === 'T3'));
  r = await A.post('/api/tables', { label: 'Patio' });
  check('new table gets an unused id', r.status === 201 && r.data.id !== 'T3', r.data);
  r = await A.post('/api/categories', { name: 'Starters' });
  check('duplicate category -> 409 (was a 500)', r.status === 409, r);
  r = await A.post('/api/categories', { name: 'Specials' });
  check('new category', r.status === 201);
  const catId = r.data.id;

  const big = await picture(2400, 1600);
  r = await A.call('POST', '/api/menu', upload('Soup', catId, new Blob([big], { type: 'image/png' }), 'soup.png'));
  check('menu item with photo', r.status === 201 && /^\/uploads\/[a-f0-9]{10}\/item_.*\.webp$/.test(r.data.image_path), r);
  const photo = r.data.image_path;
  r = await anon.get(photo);
  check('photo is publicly served', r.status === 200);
  const meta = await sharp(r.data).metadata();
  check('the photo was shrunk to at most 1024 px and saved as WebP', meta.format === 'webp' && meta.width <= 1024 && meta.height <= 1024 && r.data.length < big.length, meta);
  r = await A.call('POST', '/api/menu', upload('Fake', catId, new Blob(['just text'], { type: 'image/png' }), 'fake.png'));
  check('a file that is not a picture is refused', r.status === 400, r);
  r = await A.call('POST', '/api/menu', upload('Huge', catId, new Blob([await picture(7000, 40)], { type: 'image/png' }), 'huge.png'));
  check('a picture over 6000 px is refused', r.status === 400, r);
  r = await anon.get('/uploads/aaaaaaaaaa/x.png');
  check('unknown restaurant uploads -> 404, no folder created', r.status === 404 && !fs.existsSync(path.join(DATA, 'files', 'aaaaaaaaaa')));
  r = await A.put('/api/settings', { tax_percent: '999' });
  check('bad tax percent refused', r.status === 400);
  r = await A.put('/api/settings', { tax_percent: '12', address: '1 Road', 'bad key!': 'x' });
  check('settings update', r.status === 200);
  r = await A.get('/api/settings');
  check('settings read back', r.data.tax_percent === '12' && !('bad key!' in r.data));
  r = await A.get('/api/export/menu');
  check('menu export zip', r.status === 200 && Buffer.isBuffer(r.data) && r.data.length > 100);
  const menuZip = r.data;
  const imp = new FormData();
  imp.append('menuzip', new Blob([menuZip], { type: 'application/zip' }), 'menu.zip');
  r = await A.call('POST', '/api/export/menu/import', imp);
  check('menu import adds nothing twice', r.status === 200 && r.data.items_added === 0, r.data);
};
