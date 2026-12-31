'use strict';
/** Suite: portions, add-ons, tax per item, weight, open price, discount, charges, complimentary, and the GST exports that follow */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[bill options]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '46');
  const A = X.A;
  const cat = (await A.get('/api/categories')).data[0].id;
  const newItem = async (body) => (await A.post('/api/menu', { category_id: cat, ...body })).data;
  const order = (table, items) => A.post('/api/orders', { table_id: table, items });
  const quote = async (id) => (await A.get(`/api/orders/${id}/bill`)).data;
  const history = async () => (await A.get('/api/reports/history?tz_offset_min=0&limit=1000')).data;
  const closeBill = async (id, body = {}) => { await A.patch(`/api/orders/${id}/deliver`); return A.patch(`/api/orders/${id}/close`, { payment_method: 'cash', ...body }); };

  // ── portions
  const biryani = await newItem({ name: 'Biryani', price: 200 });
  r = await A.put(`/api/menu/${biryani.id}/variants`, { variants: [{ name: 'Half', price: 120, portion_factor: 0.5 }, { name: 'Full', price: 200 }] });
  check('portions are saved', r.status === 200 && r.data.variants.length === 2, r);
  const [half, full] = r.data.variants;
  r = await order('T1', [{ menu_item_id: biryani.id, price: 200, quantity: 1 }]);
  check('an item with portions needs one to be chosen', r.status === 400, r);
  r = await order('T1', [{ menu_item_id: biryani.id, price: 200, quantity: 1, variant_id: half.id }]);
  check('the price must be the portion price, not the menu price', r.status === 400, r);
  r = await order('T1', [{ menu_item_id: biryani.id, price: 120, quantity: 2, variant_id: half.id }]);
  const o1 = r.data;
  check('a half portion is ordered at its own price and named after it', r.status === 201 && o1.items[0].name === 'Biryani (Half)' && o1.items[0].price === 120 && o1.items[0].portion_factor === 0.5, r);
  r = await order('T1', [{ menu_item_id: biryani.id, price: 120, quantity: 1, variant_id: half.id }]);
  check('the same portion adds to the same line', r.status === 200 || r.status === 201, r);
  r = await A.get(`/api/orders/${o1.id}`);
  check('one line of 3 halves', r.data.items.length === 1 && r.data.items[0].quantity === 3 && r.data.total === 360, r.data);
  await A.patch(`/api/orders/${o1.id}/cancel`);

  // ── add-ons
  r = await A.post('/api/menu/addon-groups', { name: 'Extras', required: 0, multiple: 1, addons: [{ name: 'Egg', price: 20 }, { name: 'Cheese', price: 30 }] });
  check('an add-on group is saved with its choices', r.status === 201 && r.data.addons.length === 2, r);
  const extras = r.data;
  r = await A.post('/api/menu/addon-groups', { name: 'Spice', required: 1, multiple: 0, addons: [{ name: 'Mild', price: 0 }, { name: 'Hot', price: 0 }] });
  const spice = r.data;
  r = await A.put(`/api/menu/${biryani.id}/addon-groups`, { group_ids: [extras.id, spice.id] });
  check('the item offers both groups', r.status === 200 && r.data.group_ids.length === 2, r);
  const [egg, cheese] = extras.addons, [mild, hot] = spice.addons;
  const line = (extra = {}) => ({ menu_item_id: biryani.id, price: 170, quantity: 1, variant_id: half.id, addon_ids: [egg.id, cheese.id, mild.id], ...extra });
  r = await order('T2', [line({ addon_ids: [egg.id] })]);
  check('a required group must be chosen', r.status === 400, r);
  r = await order('T2', [line({ addon_ids: [mild.id, hot.id] })]);
  check('a one-choice group takes only one', r.status === 400, r);
  r = await order('T2', [line({ price: 120 })]);
  check('the add-ons are part of the price', r.status === 400, r);
  r = await order('T2', [line()]);
  const o2 = r.data;
  check('portion + add-ons: 120 + 20 + 30 = 170, kept on the line', r.status === 201 && o2.items[0].price === 170 && JSON.parse(o2.items[0].addons_json).length === 3, r);
  check('the menu list carries portions and add-ons for the apps', (await A.get('/api/menu')).data.find(m => m.id === biryani.id).addon_groups.length === 2);
  await A.patch(`/api/orders/${o2.id}/cancel`);

  // ── weight, open price
  const fish = await newItem({ name: 'Fish', price: 600, sold_by: 'weight', unit: 'kg' });
  check('a weighed item says its unit', fish.sold_by === 'weight' && fish.unit === 'kg', fish);
  r = await order('T3', [{ menu_item_id: fish.id, price: 600, quantity: 0.75 }]);
  const o3 = r.data;
  check('0.75 kg at 600 a kg is 450', r.status === 201 && o3.total === 450 && o3.items[0].quantity === 0.75 && o3.items[0].unit === 'kg', r);
  r = await order('T3', [{ menu_item_id: fish.id, price: 600, quantity: 0 }]);
  check('a weight of zero is refused', r.status === 400, r);
  const rice = await newItem({ name: 'Rice', price: 50 });
  r = await order('T4', [{ menu_item_id: rice.id, price: 50, quantity: 1.5 }]);
  check('a counted item cannot be a fraction', r.status === 400, r);
  r = await A.post('/api/menu', { category_id: cat, name: 'Weigh and open', price: 1, sold_by: 'weight', open_max: 100 });
  check('weight and open price cannot be combined', r.status === 400, r);
  const misc = await newItem({ name: 'Miscellaneous', price: 0, open_max: 500 });
  r = await order('T4', [{ menu_item_id: misc.id, price: 700, quantity: 1 }]);
  check('an open price above the limit is refused', r.status === 400, r);
  r = await order('T4', [{ menu_item_id: misc.id, price: 300, quantity: 1 }]);
  check('an open price inside the limit is taken', r.status === 201 && r.data.total === 300, r);
  await A.patch(`/api/orders/${o3.id}/cancel`); await A.patch(`/api/orders/${r.data.id}/cancel`);

  // ── tax per item, no-GST items
  const cake = await newItem({ name: 'Cake', price: 100, tax_percent: 18 });
  const liquor = await newItem({ name: 'Wine', price: 100, tax_mode: 'none' });
  const plain = await newItem({ name: 'Tea', price: 200 });
  r = await order('T5', [{ menu_item_id: plain.id, price: 200, quantity: 1 }, { menu_item_id: cake.id, price: 100, quantity: 1 }, { menu_item_id: liquor.id, price: 100, quantity: 1 }]);
  const o5 = r.data;
  let q = await quote(o5.id);
  check('three rates on one bill: 5% on 200, 18% on 100, none on 100', q.taxable === 300 && q.non_gst === 100 && q.tax === 28 && q.total === 428, q);

  // ── discount needs the admin PIN and a reason
  r = await A.patch(`/api/orders/${o5.id}/adjust`, { discount: { type: 'percent', value: 10 }, reason: 'Regular guest' });
  check('a discount without the PIN is refused', r.status === 403, r);
  r = await A.patch(`/api/orders/${o5.id}/adjust`, { discount: { type: 'percent', value: 10 }, reason: 'Regular guest', pin: '0000' });
  check('a wrong PIN is refused', r.status === 403, r);
  r = await A.patch(`/api/orders/${o5.id}/adjust`, { discount: { type: 'percent', value: 10 }, reason: '', pin: X.pin });
  check('a discount needs a reason', r.status === 400, r);
  r = await A.patch(`/api/orders/${o5.id}/adjust`, { discount: { type: 'percent', value: 10 }, reason: 'Regular guest', pin: X.pin });
  check('10% off is shared over the rates: total 385.20', r.status === 200 && r.data.discount === 40 && r.data.total === 385.2, r.data);
  r = await closeBill(o5.id);
  check('the bill closes', r.status === 200, r);
  const h5 = (await history()).find(o => o.id === o5.id) || (await history()).find(o => o.bill && o.bill.total === 385.2);
  const bill5 = (await history()).map(o => o.bill).find(b => b && b.total === 385.2);
  check('history shows the bill that was charged', !!bill5 && bill5.discount === 40 && bill5.non_gst === 90 && bill5.slabs.length === 3, bill5);
  r = await A.get('/api/orders/log/changes');
  check('the discount is in the bill log with who and why', r.data.some(e => e.kind === 'discount' && e.reason === 'Regular guest' && e.approved_by), r.data.slice(0, 3));
  check('dashboard revenue is after the discount', (await A.get('/api/reports/today?tz_offset_min=0')).data.revenue === 360, (await A.get('/api/reports/today?tz_offset_min=0')).data);

  // ── the GST exports
  const day = new Date().toISOString().slice(0, 10);
  r = await A.get(`/api/export/gst/gstr1?from=${day}&to=${day}&tz_offset_min=0`);
  const j = r.data;
  check('GSTR-1 has a row per rate and the no-GST sales in the nil table', r.status === 200 && j.b2cs.length === 2 && j.nil.inv[0].ngsup_amt === 90, j);
  r = await A.get(`/api/export/gst/gstr3b?from=${day}&to=${day}&tz_offset_min=0`);
  check('GSTR-3B keeps the no-GST sales apart', r.status === 200 && r.data.non_gst_outward === 90 && r.data.outward_taxable.total_taxable_value === 270, r.data);
  r = await A.get(`/api/export/gst/gstr9?from=${day}&to=${day}&tz_offset_min=0`);
  check('GSTR-9 has the rate table and the no-GST value at the top level, where the screen reads them', r.status === 200 && Array.isArray(r.data.rate_wise) && r.data.rate_wise.length === 2 && r.data.non_gst_value === 90, r.data);

  // ── charges: the restaurant's own, on parcels only; only an admin can waive them
  r = await A.put('/api/settings', { bill_charges: JSON.stringify([{ label: 'Packing', type: 'fixed', value: 10, applies: 'parcel' }, { label: 'Service', type: 'percent', value: 10, applies: 'dine_in' }]) });
  check('charges are saved', r.status === 200, r);
  r = await order('T6', [{ menu_item_id: plain.id, price: 200, quantity: 1 }]);
  q = await quote(r.data.id);
  check('a dine-in bill gets the service charge: 200 + 20 at 5% = 231', q.charges === 20 && q.total === 231, q);
  const asParcel = (await A.get(`/api/orders/${r.data.id}/bill?order_type=parcel`)).data;
  check('asked as a parcel, the same bill gets the packing charge instead: 200 + 10 at 5% = 220.50', asParcel.charges === 10 && asParcel.total === 220.5, asParcel);
  r = await A.patch(`/api/orders/${r.data.id}/adjust`, { waive_charges: true, reason: 'Guest complaint', pin: X.pin });
  check('an admin can waive the charges: 210', r.status === 200 && r.data.charges === 0 && r.data.total === 210, r.data);
  const dineId = (await A.get('/api/orders/active')).data.find(o => o.table_id === 'T6');
  r = await closeBill(dineId.id);
  const closed6 = (await history()).map(o => o.bill).find(b => b && b.total === 210);
  check('the waived bill closes at 210 with no charge', !!closed6 && closed6.charges === 0, closed6);

  // ── complimentary: nothing to pay, no invoice number, outside the GST return
  r = await order('T7', [{ menu_item_id: plain.id, price: 200, quantity: 1 }]);
  const o7 = r.data;
  r = await A.patch(`/api/orders/${o7.id}/adjust`, { complimentary: { category: 'nonsense' }, reason: 'Owner dinner', pin: X.pin });
  check('a complimentary bill needs a real category', r.status === 400, r);
  r = await A.patch(`/api/orders/${o7.id}/adjust`, { complimentary: { category: 'owner' }, reason: 'Owner dinner', pin: X.pin });
  check('complimentary bill is zero', r.status === 200 && r.data.total === 0 && r.data.waived > 0, r.data);
  r = await closeBill(o7.id);
  const comp = (await history()).find(o => o.id === o7.id);
  check('it closes with no invoice number and no payment', r.status === 200 && comp.invoice_no === null && comp.payment_method === 'complimentary' && comp.bill.total === 0, comp);
  r = await A.get(`/api/export/gst/gstr1/preview?from=${day}&to=${day}&tz_offset_min=0`);
  check('the GST return does not count it and reports it separately', r.status === 200 && r.data.complimentary.count === 1 && r.data.order_count === 2, r.data);
  r = await A.get('/api/reports/today?tz_offset_min=0');
  check('the dashboard does not count it as revenue', r.data.revenue === 360 + 200, r.data);

  // ── a missed bill can carry portions, add-ons, weights and typed prices
  const dish = await newItem({ name: 'Late dish', price: 100 });
  r = await A.put(`/api/menu/${dish.id}/variants`, { variants: [{ name: 'Small', price: 80 }, { name: 'Large', price: 150 }] });
  const large = r.data.variants.find(v => v.name === 'Large');
  r = await A.post('/api/orders/late-bill', { table_id: 'T1', payment_method: 'cash', reason: 'Not rung up', pin: X.pin, items: [{ menu_item_id: dish.id, price: 150, quantity: 2, variant_id: large.id }] });
  check('a missed bill takes an item with a portion', r.status === 201 && r.data.total === 315, r);
  r = await A.post('/api/orders/late-bill', { table_id: 'T1', payment_method: 'cash', reason: 'Fish was weighed', pin: X.pin, items: [{ menu_item_id: fish.id, price: 600, quantity: 0.5 }] });
  check('and a weighed item', r.status === 201 && r.data.total === 315, r);
  r = await A.post('/api/orders/late-bill', { table_id: 'T1', payment_method: 'cash', reason: 'Odd job', pin: X.pin, items: [{ menu_item_id: misc.id, price: 200, quantity: 1 }] });
  check('and an item with a typed price', r.status === 201 && r.data.total === 210, r);
  r = await A.post('/api/orders/late-bill', { table_id: 'T1', payment_method: 'cash', reason: 'Too much', pin: X.pin, items: [{ menu_item_id: misc.id, price: 900, quantity: 1 }] });
  check('a typed price is still held to the owner\'s limit', r.status === 400, r);
};
