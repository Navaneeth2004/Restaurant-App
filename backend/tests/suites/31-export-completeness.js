'use strict';
/** Suite: what the exports carry: bill styles in the root export, owners matched by email, menu kitchens, restore warning */
const AdmZip = require('adm-zip');
const sharp = require('sharp');
const central = require('../../src/db/central');
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client, ROOT } = t;
  let r;

  console.log('\n[export completeness]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '31');
  const Y = await makeRestaurant(t, R, '32');
  const A = X.A;
  const importFile = (buf, fields = {}) => {
    const fd = new FormData();
    fd.append('file', new Blob([buf]), 'x.zip');
    for (const [k, v] of Object.entries({ password: ROOT.password, ...fields })) fd.append(k, v);
    return R.call('POST', '/api/root/import', fd);
  };
  const exportZip = async (opts = {}) => new AdmZip((await R.post('/api/root/export', { password: ROOT.password, ...opts })).data);

  // a design with a picture, a rule, and a restaurant that picked it
  const png = await sharp({ create: { width: 300, height: 80, channels: 3, background: { r: 20, g: 120, b: 200 } } }).png().toBuffer();
  const fd = new FormData();
  fd.append('image', new Blob([png], { type: 'image/png' }), 'b.png');
  const asset = (await R.call('POST', '/api/root/bill-assets', fd)).data.id;
  const core = [{ type: 'restaurant', align: 'left' }, { type: 'items' }, { type: 'totals' }];
  r = await R.post('/api/root/bill-styles', { name: 'Exported look', price: 0, spec: { v: 2, paper: '80mm', page: { font: 'serif', size: 13, accent: '#0EA5E9' }, blocks: [{ type: 'image', asset, width: 80, align: 'center' }, ...core] } });
  check('a style with a picture exists', r.status === 201, r);
  r = await R.put('/api/root/bill-styles/exported-look/rules', { rules: [{ target: `rest:${Y.id}`, mode: 'hidden' }] });
  check('and a rule', r.status === 200, r);
  r = await A.put('/api/bill-styles/selected', { slug: 'exported-look' });
  check('the restaurant picks it', r.status === 200, r);

  const zip = await exportZip({ tenants: true });
  const names = zip.getEntries().map(e => e.entryName);
  const styles = JSON.parse(zip.readAsText('bill-styles.json'));
  check('the root export holds the designs, rules and pictures',
    styles.some(s => s.slug === 'exported-look') && JSON.parse(zip.readAsText('bill-style-rules.json')).some(x => x.target === `rest:${Y.id}`)
    && JSON.parse(zip.readAsText('bill-assets.json')).some(a => a.id === asset) && names.includes(`bill-assets/${asset}.webp`), names);
  check('the manifest counts the styles', JSON.parse(zip.readAsText('manifest.json')).counts.bill_styles === styles.length);

  const buffer = zip.toBuffer();
  const preview = (b) => { const f = new FormData(); f.append('file', new Blob([b]), 'x.zip'); f.append('password', ROOT.password); return R.call('POST', '/api/root/import/preview', f); };
  r = await preview(buffer);
  check('the preview keeps what already exists', r.status === 200 && r.data.bill_styles.add === 0 && r.data.bill_styles.skip >= 1 && r.data.bill_assets.skip >= 1 && r.data.bill_style_rules.skip >= 1, r.data);
  r = await importFile(buffer);
  check('importing onto the same server changes no style', r.status === 200 && r.data.bill_styles.added === 0 && r.data.bill_assets.added === 0 && r.data.bill_style_rules.added === 0 && r.data.errors.length === 0, r.data);

  // the "new server" case: the design, its rule and its picture are gone
  await R.del('/api/root/bill-styles/exported-look');
  central.prepare('DELETE FROM bill_assets WHERE id = ?').run(asset);
  r = await preview(buffer);
  check('the preview says they would come back', r.status === 200 && r.data.bill_styles.add >= 1 && r.data.bill_assets.add === 1 && r.data.bill_style_rules.add >= 1, r.data);
  r = await importFile(buffer);
  check('import brings the design, rule and picture back', r.status === 200 && r.data.bill_styles.added >= 1 && r.data.bill_assets.added === 1 && r.data.bill_style_rules.added >= 1, r.data);
  r = await A.get('/api/bill-styles/current');
  check('the restaurant\'s bills use its style again', r.status === 200 && r.data && r.data.slug === 'exported-look', r.data);
  const back = central.prepare('SELECT data FROM bill_assets WHERE id = ?').get(asset);
  check('and the picture is stored again, as the same WebP', !!back && (await sharp(back.data).metadata()).format === 'webp');

  // an owner who exists under another id is matched by email
  const owner = JSON.parse(zip.readAsText('owners.json')).find(o => o.email === X.email);
  const row = JSON.parse(zip.readAsText('restaurants.json')).find(x => x.owner_id === owner.id);
  const small = new AdmZip();
  const put = (name, value) => small.addFile(name, Buffer.from(JSON.stringify(value)));
  put('manifest.json', JSON.parse(zip.readAsText('manifest.json')));
  put('owners.json', [{ ...owner, id: 'ghost-owner' }]);
  put('restaurants.json', [{ ...row, id: 'abcdef0123', name: 'Same owner, other id', owner_id: 'ghost-owner' }]);
  r = await importFile(small.toBuffer());
  check('an owner with the same email is reused', r.status === 200 && r.data.owners.skipped === 1 && r.data.owners.added === 0 && r.data.restaurants.added === 1 && r.data.errors.length === 0, r.data);
  r = await R.get('/api/root/restaurants/abcdef0123');
  check('and the restaurant belongs to that owner', r.status === 200 && r.data.owner && r.data.owner.email === X.email, r.data);

  // menu export carries the kitchens
  r = await A.post('/api/kitchens', { name: 'Food' });
  r = await A.post('/api/kitchens', { name: 'Ice cream' });
  const ice = r.data;
  r = await A.get('/api/menu');
  const cream = r.data.find(m => m.name === 'Ice Cream');
  const form = new FormData();
  form.append('kitchen_id', String(ice.id));
  await A.call('PUT', `/api/menu/${cream.id}`, form);
  r = await A.get('/api/export/menu');
  const menuJson = JSON.parse(new AdmZip(r.data).readAsText('menu.json'));
  check('the menu export lists the kitchens and each item\'s kitchen',
    menuJson.version === 3 && menuJson.kitchens.map(k => k.name).join() === 'Food,Ice cream' && menuJson.items.find(i => i.name === 'Ice Cream').kitchen_name === 'Ice cream'
    && menuJson.items.find(i => i.name === 'Crispy Wings').kitchen_name === null, menuJson.kitchens);

  const gelato = { ...menuJson.items.find(i => i.name === 'Ice Cream'), name: 'Gelato' };
  r = await Y.A.post('/api/export/menu/import', { categories: menuJson.categories, kitchens: menuJson.kitchens, items: [gelato] });
  check('importing it creates the kitchen', r.status === 200 && r.data.items_added === 1 && r.data.kitchens_added === 1, r);
  r = await Y.A.get('/api/kitchens');
  const kitchen = r.data.find(k => k.name === 'Ice cream');
  r = await Y.A.get('/api/menu');
  check('and the item goes to it', !!kitchen && r.data.find(m => m.name === 'Gelato').kitchen_id === kitchen.id, r.data.find(m => m.name === 'Gelato'));
  r = await Y.A.post('/api/export/menu/import', { categories: menuJson.categories, items: [{ ...gelato, name: 'Gelato 2', kitchen_name: 'ICE CREAM' }] });
  check('a kitchen with the same name is reused, not created twice', r.status === 200 && r.data.items_added === 1 && r.data.kitchens_added === 0, r);
  r = await Y.A.post('/api/export/menu/import', { categories: menuJson.categories, items: [{ ...gelato, name: 'Old file' , kitchen_name: undefined }] });
  check('an older file without kitchens still imports', r.status === 200 && r.data.items_added === 1, r);

  // restore: the backup remembers a style this server no longer has
  r = await A.get('/api/backup/download');
  const backup = r.data;
  await R.del('/api/root/bill-styles/exported-look');
  const up = new FormData();
  up.append('backup', new Blob([backup], { type: 'application/zip' }), 'b.zip');
  r = await A.call('POST', '/api/backup/restore', up);
  check('restore warns about the missing bill style', r.status === 200 && Array.isArray(r.data.warnings) && r.data.warnings.length === 1 && /exported-look/.test(r.data.warnings[0]), r.data);
  r = await Y.A.get('/api/backup/download');
  const fine = new FormData();
  fine.append('backup', new Blob([r.data], { type: 'application/zip' }), 'b.zip');
  r = await Y.A.call('POST', '/api/backup/restore', fine);
  check('and says nothing when nothing is missing', r.status === 200 && r.data.warnings.length === 0, r.data);
};
