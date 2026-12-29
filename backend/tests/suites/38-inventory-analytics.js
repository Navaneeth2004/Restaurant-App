'use strict';
/** Suite: inventory analytics, exports, who may use the Inventory screen, plan limit, count log and automatic start of day */
const autoReset = require('../../src/services/inventory/auto-reset');

module.exports = async (t) => {
  const { check, base, Client } = t;
  const A = t.S.shopA;
  let r;
  console.log('\n[inventory analytics]');

  const list = (await A.get('/api/inventory')).data.ingredients;
  const chicken = list.find(i => i.name === 'Chicken');
  const rice = (await A.post('/api/inventory/ingredients', { name: 'Rice', unit: 'kg', low_level: '5', cost: '60', opening: '50' })).data;

  // a second delivery at a higher price, wastage with its reason, then two stocktakes a little apart
  await A.post('/api/inventory/receive', { supplier: 'Market', lines: [{ ingredient_id: chicken.id, quantity: '10', cost: '260' }] });
  await A.post('/api/inventory/wastage', { ingredient_id: rice.id, quantity: '2', reason: 'Spilled' });
  await A.post('/api/inventory/stocktake', { counts: [{ ingredient_id: rice.id, counted: '40' }] });

  r = await A.get(`/api/inventory/analytics${t.tz}`);
  const d = r.data;
  check('the analytics load for the admin', r.status === 200 && d.summary && Array.isArray(d.attention) && d.recipes.available === false, r);
  check('stock value is stock times cost', Math.abs(d.summary.stock_value - d.stock.reduce((s, i) => s + i.stock * i.cost, 0)) < 0.01, d.summary);
  check('purchases are valued with the price paid', d.purchases.total_value >= 10 * 260 && d.purchases.by_supplier.some(s => s.supplier === 'Market'), d.purchases);
  check('a delivery price rise is listed', d.purchases.price_changes.some(c => c.name === 'Chicken' && c.pct > 10), d.purchases.price_changes);
  check('and shows up in what needs attention', d.attention.some(a => a.kind === 'price'), d.attention);
  check('wastage is grouped by reason, ingredient and person', d.wastage.by_reason.some(x => x.reason === 'Spilled' && x.value === 120) && d.wastage.by_ingredient[0].name, d.wastage);
  check('wastage is a share of what was bought', d.wastage.pct_of_purchases > 0, d.wastage);
  const tk = d.stocktakes.find(x => x.name === 'Rice');
  check('a stocktake shows expected, counted and what is missing', tk && tk.expected === 48 && tk.counted === 40 && tk.used === 8, d.stocktakes);
  check('the sold section is there', Array.isArray(d.sold.items) && Array.isArray(d.sold.daily), d.sold.summary);

  r = await A.get('/api/inventory/analytics?from=2030-01-01&to=2030-01-02');
  check('an empty period gives empty lists, not an error', r.status === 200 && r.data.purchases.total_value === 0 && r.data.wastage.total_value === 0, r);
  r = await A.get('/api/inventory/analytics?from=2031-01-02&to=2031-01-01');
  check('a backwards period is refused', r.status === 400, r);

  r = await A.get(`/api/inventory/ledger${t.tz}&reason=wastage`);
  check('the ledger can be filtered', r.status === 200 && r.data.total >= 1 && r.data.rows.every(x => x.reason === 'wastage'), r);
  r = await A.get(`/api/inventory/ingredients/${rice.id}/series${t.tz}`);
  check("one ingredient's stock over time", r.status === 200 && r.data.days.length > 0 && r.data.days[r.data.days.length - 1].stock === 40 && r.data.wasted === 2, r);

  // exports
  for (const type of ['stock', 'ledger', 'wastage']) {
    r = await A.get(`/api/export/inventory?type=${type}`);
    check(`the ${type} file downloads as CSV`, r.status === 200 && /Ingredient|Date/.test(String(r.data)), r.status);
  }
  r = await A.get('/api/export/inventory?type=stock&format=json');
  check('and as JSON', r.status === 200 && Array.isArray(r.data) && r.data.length >= 2, r);
  r = await A.get('/api/export/inventory?type=other');
  check('an unknown file type is refused', r.status === 400, r);

  // portion count log
  const menu = (await A.get('/api/menu')).data;
  const item = menu[0];
  const table = (await A.get('/api/tables')).data.find(x => x.status === 'empty' && !x.is_parcel);
  await A.put(`/api/menu/${item.id}`, { stock_count: '4', stock_start: '4' });
  await A.post('/api/menu/start-of-day');
  await A.post('/api/orders', { table_id: table.id, items: [{ menu_item_id: item.id, name: item.name, price: item.price, quantity: 4, note: '' }] });
  r = await A.get(`/api/inventory/analytics${t.tz}`);
  const day = r.data.sold.counted_days.find(x => x.name === item.name);
  check('a counted item is logged: started, sold, sold out time', day && day.start === 4 && day.sold === 4 && day.sold_out_at, r.data.sold.counted_days);
  check('and tells the owner it sold out today', r.data.attention.some(a => a.kind === 'sold_out'), r.data.attention);
  const open = (await A.get(`/api/orders/table/${table.id}`)).data;
  await A.patch(`/api/orders/${open.id}/cancel`);
  await A.put(`/api/menu/${item.id}`, { stock_count: '', stock_start: '' });

  // automatic start of day
  r = await A.put('/api/settings', { counts_reset_time: '6am' });
  check('a bad start-of-day time is refused', r.status === 400, r);
  await A.put(`/api/menu/${item.id}`, { stock_count: '1', stock_start: '9' });
  await A.put('/api/settings', { counts_auto_reset: 'true', counts_reset_time: '00:00', tz_offset_min: '0' });
  check('the day is started by itself when it is due', autoReset.runDue() >= 1 && (await A.get('/api/menu')).data.find(m => m.id === item.id).stock_count === 9);
  check('and only once a day', autoReset.runDue() === 0);
  await A.put('/api/settings', { counts_auto_reset: 'false' });
  await A.put(`/api/menu/${item.id}`, { stock_count: '', stock_start: '' });

  // menu file carries counts
  await A.put(`/api/menu/${item.id}`, { stock_count: '7', stock_start: '10' });
  r = await A.get('/api/export/menu');
  check('the menu export is available', r.status === 200, r.status);
  await A.put(`/api/menu/${item.id}`, { stock_count: '', stock_start: '' });

  // plan limit
  const R = new Client(base);
  await t.rootLogin(R);
  await R.patch(`/api/root/restaurants/${t.S.shopId}`, { limits: { max_ingredients: 2 } });
  r = await A.post('/api/inventory/ingredients', { name: 'Salt', unit: 'kg' });
  check('the plan limit on ingredients is enforced', r.status === 403 && r.data.code === 'plan_limit', r);
  await R.patch(`/api/root/restaurants/${t.S.shopId}`, { limits: {} });
  r = await A.post('/api/inventory/ingredients', { name: 'Salt', unit: 'kg' });
  check('and lifting it allows more', r.status === 201, r);

  // waiter: sees stock, records it, but sees no costs, no analytics, no exports
  const made = await A.post('/api/staff', { name: 'Stock helper', pin: '2846', role: 'waiter', admin_pin: t.S.shopPin });
  r = await A.post('/api/staff/verify', { pin: '2846' });
  if (r.status === 200 && r.data.role === 'waiter') {
    r = await A.get('/api/inventory');
    check('a waiter can open the stock list, without costs', r.status === 200 && r.data.ingredients.length > 0 && r.data.ingredients.every(i => i.cost === undefined) && r.data.can_manage === false, r);
    r = await A.post('/api/inventory/wastage', { ingredient_id: rice.id, quantity: '1', reason: 'Spilled' });
    check('a waiter can record wastage', r.status === 201, r);
    r = await A.post('/api/inventory/receive', { lines: [{ ingredient_id: rice.id, quantity: '5', cost: '1' }] });
    check('and a delivery, but the price they type is ignored', r.status === 201 && r.data.ingredients.find(i => i.id === rice.id).cost === undefined, r);
    r = await A.post('/api/inventory/ingredients', { name: 'Sugar', unit: 'kg' });
    check('a waiter cannot add ingredients', r.status === 403, r);
    r = await A.get('/api/inventory/analytics');
    check('a waiter cannot open analytics', r.status === 403, r);
    r = await A.get('/api/export/inventory?type=stock');
    check('a waiter cannot download the files', r.status === 403, r);
    await A.post('/api/staff/verify', { pin: t.S.shopPin });
    await A.del(`/api/staff/${made.data.id}`, { admin_pin: t.S.shopPin });
  } else {
    check('the waiter login worked for the role checks', false, { made, r });
  }
  r = await A.get('/api/inventory');
  check('the admin sees costs again', r.status === 200 && r.data.ingredients.some(i => i.cost !== undefined) && r.data.can_manage === true, r);
};
