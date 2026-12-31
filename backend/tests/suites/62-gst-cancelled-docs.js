'use strict';
/** Suite: the GST document summary counts cancelled invoices from the deleted-bills log, first and last number included, and lists them with reasons */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[GST: cancelled invoices]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '62');
  const A = X.A;
  const tz = '?tz_offset_min=330';
  const cat = (await A.get('/api/categories')).data[0].id;
  const item = (await A.post('/api/menu', { category_id: cat, name: 'Thali', price: 100, tax_mode: 'none' })).data;
  const sale = async (table) => {
    const o = (await A.post('/api/orders', { table_id: table, items: [{ menu_item_id: item.id, name: item.name, price: item.price, quantity: 1, note: '' }] })).data;
    await A.patch(`/api/orders/${o.id}/deliver`);
    await A.patch(`/api/orders/${o.id}/close`, { payment_method: 'cash' });
    return o.id;
  };
  const ids = [];
  for (const table of ['T1', 'T2', 'T3', 'T4', 'T5']) ids.push(await sale(table));   // invoices 1 to 5

  r = await A.get(`/api/export/gst/gstr1${tz}`);
  const before = r.data.doc_issue.doc_det[0].docs[0];
  check('with nothing deleted: 5 issued, none cancelled', before.totnum === 5 && before.cancel === 0 && before.net_issue === 5, before);

  for (const [i, why] of [[0, 'Entered twice'], [2, 'Guest left'], [4, 'Wrong table']]) {
    r = await A.post('/api/orders/delete-records', { order_ids: [ids[i]], pin: X.pin, reason: why });
    check(`bill ${i + 1} deleted`, r.status === 200, r);
  }
  r = await A.get(`/api/export/gst/gstr1${tz}`);
  const docs = r.data.doc_issue.doc_det[0].docs[0];
  check('the first and last numbers still count: 5 numbers, 3 cancelled, 2 net', docs.totnum === 5 && docs.cancel === 3 && docs.net_issue === 2, docs);
  check('the range starts at the deleted first bill and ends at the deleted last one', docs.from !== docs.to && /1$/.test(docs.from) && /5$/.test(docs.to), docs);

  r = await A.get(`/api/export/gst/gstr1/preview${tz}`);
  const list = r.data.cancelled_invoices;
  check('the preview lists each deleted invoice with its reason', Array.isArray(list) && list.length === 3
    && list.map(x => x.reason).join('|') === 'Entered twice|Guest left|Wrong table' && list.every(x => x.invoice_no && x.sold_on && x.deleted_on), list);
};
