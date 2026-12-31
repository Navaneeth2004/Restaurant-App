'use strict';
/** Suite: the lowest price of an open-price item, and short codes for menu items */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[open price minimum and short codes]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '52');
  const A = X.A;
  const cat = (await A.get('/api/categories')).data[0].id;
  const make = (body) => A.post('/api/menu', { category_id: cat, ...body });

  // the lowest price
  r = await make({ name: 'Market fish', price: 0, open_max: 800, open_min: 100 });
  const fish = r.data;
  check('an open-price item can have a lowest and a highest price', r.status === 201 && fish.open_min === 100 && fish.open_max === 800, r);
  r = await make({ name: 'Bad min', price: 0, open_max: 800, open_min: 900 });
  check('the lowest must be below the highest', r.status === 400, r);
  r = await make({ name: 'Min alone', price: 50, open_min: 10 });
  check('a lowest price needs a highest (an open-price item)', r.status === 400, r);
  const order = (price) => A.post('/api/orders', { table_id: 'T1', items: [{ menu_item_id: fish.id, price, quantity: 1 }] });
  r = await order(50);
  check('a price under the lowest is refused', r.status === 400 && /at least 100/.test(r.data.error), r);
  r = await order(900);
  check('and one over the highest', r.status === 400, r);
  r = await order(450);
  check('a price in between is taken', r.status === 201 && r.data.items[0].price === 450, r);
  await A.patch(`/api/orders/${r.data.id}/cancel`);

  // short codes
  r = await make({ name: 'Veg Biryani', price: 180, short_code: ' v12 ' });
  const veg = r.data;
  check('an item can have a short code, kept in capitals', r.status === 201 && veg.short_code === 'V12', r);
  r = await make({ name: 'Chicken Biryani', price: 220, short_code: 'v12' });
  check('two items cannot share a code', r.status === 409, r);
  r = await make({ name: 'Bad code', price: 10, short_code: 'a b' });
  check('a code is letters and digits only', r.status === 400, r);
  r = await make({ name: 'Chicken Biryani', price: 220, short_code: '13' });
  const chicken = r.data;
  r = await A.put(`/api/menu/${chicken.id}`, { short_code: 'V12' });
  check('a code cannot be moved onto a taken one', r.status === 409, r);
  r = await A.put(`/api/menu/${veg.id}`, { short_code: 'V12', price: 190 });
  check('an item keeps its own code when it is edited', r.status === 200 && r.data.short_code === 'V12' && r.data.price === 190, r);
  r = await A.put(`/api/menu/${veg.id}`, { short_code: '' });
  check('a code can be removed', r.status === 200 && r.data.short_code === null, r);
  r = await A.put(`/api/menu/${chicken.id}`, { short_code: 'V12' });
  check('and then used by another item', r.status === 200 && r.data.short_code === 'V12', r);

  r = await A.get('/api/menu');
  check('the menu carries the codes', r.data.find(m => m.id === chicken.id).short_code === 'V12');
};
