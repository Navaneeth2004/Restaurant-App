'use strict';
/** Suite: what the exports carry: the root export leaves bill styles to the restaurants, owners matched by email, menu kitchens */
const AdmZip = require('adm-zip');
const fs = require('fs');
const os = require('os');
const path = require('path');
const Database = require('better-sqlite3');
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

  // bill styles belong to the restaurant: a style is in its own database, not in the root export's lists
  r = await A.post('/api/bill-styles', { name: 'Exported look', spec: { v: 2, paper: '80mm', page: { font: 'serif' }, blocks: [{ type: 'items' }, { type: 'totals' }] } });
  check('a restaurant has a style of its own', r.status === 201, r);
  const zip = await exportZip({ tenants: true });
  const names = zip.getEntries().map(e => e.entryName);
  check('the root export has no bill style lists any more', !names.some(n => n.startsWith('bill-')) && JSON.parse(zip.readAsText('manifest.json')).counts.bill_styles === undefined, names);

  const dbFile = path.join(os.tmpdir(), `pos_test_${X.id}.db`);
  fs.writeFileSync(dbFile, zip.getEntry(`tenants/${X.id}.db`).getData());
  const copy = new Database(dbFile, { readonly: true });
  const inCopy = copy.prepare('SELECT slug FROM bill_styles').all().map(x => x.slug);
  copy.close();
  fs.unlinkSync(dbFile);
  check('but the restaurant\'s own database in the export carries it', inCopy.join() === 'exported-look', inCopy);

  const buffer = zip.toBuffer();
  const preview = (b) => { const f = new FormData(); f.append('file', new Blob([b]), 'x.zip'); f.append('password', ROOT.password); return R.call('POST', '/api/root/import/preview', f); };
  r = await preview(buffer);
  check('the preview counts no bill styles', r.status === 200 && r.data.bill_styles === undefined && r.data.bill_assets === undefined, r.data);
  r = await importFile(buffer);
  check('importing it reports no bill styles and no errors', r.status === 200 && r.data.bill_styles === undefined && r.data.errors.length === 0, r.data);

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
    menuJson.version === 4 && menuJson.kitchens.map(k => k.name).join() === 'Food,Ice cream' && menuJson.items.find(i => i.name === 'Ice Cream').kitchen_name === 'Ice cream'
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

  // portions, add-ons, GST and selling options travel with the menu
  r = await A.put(`/api/menu/${cream.id}/variants`, { variants: [{ name: 'Scoop', price: 40, portion_factor: 0.5 }, { name: 'Tub', price: 120, portion_factor: 1 }] });
  check('portions are saved on the item', r.status === 200, r);
  r = await A.post('/api/menu/addon-groups', { name: 'Toppings', required: false, multiple: true, addons: [{ name: 'Nuts', price: 15 }, { name: 'Sauce', price: 10 }] });
  const toppings = r.data;
  r = await A.put(`/api/menu/${cream.id}/addon-groups`, { group_ids: [toppings.id] });
  const tax = new FormData();
  tax.append('tax_mode', 'gst'); tax.append('tax_percent', '5');
  r = await A.call('PUT', `/api/menu/${cream.id}`, tax);
  check('the item has its own GST rate', r.status === 200 && r.data.tax_percent === 5, r);
  r = await A.get('/api/export/menu');
  const full = JSON.parse(new AdmZip(r.data).readAsText('menu.json'));
  const exported = full.items.find(i => i.name === 'Ice Cream');
  check('the export lists the add-on groups and, on each item, its portions, add-ons, GST and selling options',
    full.add_on_groups.length === 1 && full.add_on_groups[0].addons.length === 2 && exported.variants.map(v => v.name).join() === 'Scoop,Tub'
    && exported.variants[0].portion_factor === 0.5 && exported.addon_groups.join() === 'Toppings' && exported.tax_percent === 5 && exported.sold_by === 'unit', full);
  r = await Y.A.post('/api/export/menu/import', { categories: full.categories, add_on_groups: full.add_on_groups, items: [{ ...exported, name: 'Sundae' }] });
  check('importing it adds the group and the item', r.status === 200 && r.data.items_added === 1 && r.data.groups_added === 1, r);
  r = await Y.A.get('/api/menu');
  const sundae = r.data.find(m => m.name === 'Sundae');
  check('the new item has its portions, its add-on group, its own GST rate and the same stock share',
    sundae && sundae.variants.length === 2 && sundae.variants[0].portion_factor === 0.5 && sundae.addon_groups.length === 1 && sundae.addon_groups[0].addons.length === 2 && sundae.tax_percent === 5, sundae);
  r = await Y.A.post('/api/export/menu/import', { categories: full.categories, add_on_groups: full.add_on_groups, items: [{ ...exported, name: 'Sundae 2' }] });
  r = await Y.A.get('/api/menu/addon-groups');
  check('an add-on group with the same name is reused, not made twice', r.data.length === 1, r.data);
  r = await Y.A.post('/api/export/menu/import', { categories: full.categories, items: [{ ...exported, name: 'Bad', variants: [{ name: '', price: 1 }] }, { ...exported, name: 'Bad 2', tax_percent: 500 }] });
  check('an item whose portions or GST rate are not valid is skipped, not half-added', r.status === 200 && r.data.items_added === 0 && r.data.items_skipped === 2, r);
};
