'use strict';
/** Suite: the print helper (a device paired with its own code that takes the kitchen tickets) */
module.exports = async (t) => {
  const { check, Client, base } = t;
  const A = t.S.shopA;
  const menu = await A.get('/api/menu');
  const wings = menu.data.find(m => m.name === 'Crispy Wings');
  let r;

  console.log('\n[print helper]');
  await A.put('/api/settings', { kitchen_output: 'kot' });

  r = await A.post('/api/auth/pairing-code', { role_lock: 'printer' });
  check('the admin makes a code for the print helper', r.status === 200 && /^\d{6}$/.test(r.data.code) && r.data.role_lock === 'printer', r);
  const code = r.data.code;

  const H = new Client(base);
  r = await H.post('/api/auth/device/pair-helper', { code: '000000' });
  check('a wrong code is refused', r.status === 400, r);
  r = await H.post('/api/auth/device/pair-helper', { code, device_name: 'Kitchen PC' });
  check('the helper pairs and gets its device key', r.status === 200 && r.data.linked && typeof r.data.device_key === 'string' && r.data.device_key.includes('.'), r);
  H.jar.pos_device = r.data.device_key;
  r = await H.post('/api/auth/device/pair-helper', { code });
  check('the code works once', r.status === 400, r);

  r = await A.post('/api/auth/pairing-code', { role_lock: 'kitchen' });
  r = await new Client(base).post('/api/auth/device/pair-helper', { code: r.data.code });
  check('a staff code does not work in the helper', r.status === 400, r);

  check('no helper is on line before it asks for work', (await A.get('/api/print-jobs/helper')).data.online === 0);
  r = await H.get('/api/helper/config');
  check('the helper reads its settings', r.status === 200 && r.data.paper_mm === 58 && Array.isArray(r.data.kitchens) && r.data.output === 'kot', r);
  r = await A.get('/api/helper/config');
  check('a normal device is not a helper', r.status === 403, r);
  r = await new Client(base).get('/api/helper/jobs');
  check('nobody without a device key gets in', r.status === 401, r);

  await A.post('/api/orders', { table_id: 'T5', items: [{ menu_item_id: wings.id, name: wings.name, price: wings.price, quantity: 2, note: 'extra <hot>' }] });
  r = await H.get('/api/helper/sample');
  check('the helper can ask for a sample ticket to test print', r.status === 200 && r.data.html.includes('Chicken Biryani') && r.data.paper_mm === 58, r);
  r = await H.get('/api/helper/jobs?serves=99999');
  check('a helper that serves another kitchen is not offered these tickets', r.status === 200 && r.data.waiting.length === 0, r.data);
  check('and does not count as printing for this kitchen', (await A.get('/api/print-jobs?kitchen_id=1')).data.helper_online === false);
  r = await H.get('/api/helper/jobs');
  const job = r.data.waiting && r.data.waiting[r.data.waiting.length - 1];
  check('the helper sees the waiting ticket with the page to print', r.status === 200 && job && job.kind === 'new' && job.html.includes('NEW ORDER') && job.html.includes('Table 5'), r);
  check('each ticket carries what the helper reads: kitchen, paper width, page', 'kitchen_id' in job && job.paper_mm === 58 && typeof job.html === 'string' && !job.html.includes('overflow: visible'));
  check('the ticket page escapes what staff typed', job.html.includes('extra &lt;hot&gt;') && !job.html.includes('<hot>'));
  check('the helper counts as on line', (await A.get('/api/print-jobs/helper')).data.online === 1 && (await A.get('/api/print-jobs')).data.helper_online === true);

  r = await H.post(`/api/helper/jobs/${job.id}/claim`);
  check('the helper takes the ticket', r.status === 200 && r.data.status === 'claimed' && r.data.html.includes('Table 5'), r);
  r = await A.post(`/api/print-jobs/${job.id}/claim`);
  check('a kitchen screen cannot take it as well', r.status === 409, r);
  r = await H.post(`/api/helper/jobs/${job.id}/printed`);
  check('it is reported printed', r.status === 200, r);
  check('a printed ticket is not waiting any more', !(await H.get('/api/helper/jobs')).data.waiting.some(j => j.id === job.id));
  check('the kitchen screen sees it printed', (await A.get(`/api/print-jobs?kitchen_id=${job.kitchen_id ?? ''}`)).data.recent.find(j => j.id === job.id).status === 'printed');

  await A.post('/api/orders', { table_id: 'T5', items: [{ menu_item_id: wings.id, name: wings.name, price: wings.price, quantity: 1 }] });
  const next = (await H.get('/api/helper/jobs')).data.waiting.pop();
  await H.post(`/api/helper/jobs/${next.id}/claim`);
  r = await H.post(`/api/helper/jobs/${next.id}/failed`, { error: 'Printer is offline' });
  check('a failure is reported with its reason', r.status === 200 && (await A.get(`/api/print-jobs?kitchen_id=${next.kitchen_id ?? ''}`)).data.recent.find(j => j.id === next.id).error === 'Printer is offline');
  r = await H.post('/api/helper/jobs/999999/claim');
  check('an unknown ticket is a 404', r.status === 404, r);

  // customer bills
  const bill = { paper: '80mm', spec: null, data: null, classic: { header: { name: 'Cafe', tableLabel: 'Table 5' }, items: [], totals: { subtotal: 100, tax: 5, total: 105 }, sym: '₹', taxPercent: 5, footer: '' } };
  await H.get('/api/helper/jobs?serves=none');
  r = await A.post('/api/print-jobs/bill', bill);
  check('a bill is refused while no bill printer is connected (the browser prints it instead)', r.status === 409 && r.data.code === 'no_bill_printer', r);
  r = await H.get('/api/helper/jobs?serves=bill');
  check('a helper that serves only bills is offered no kitchen tickets', r.status === 200 && r.data.waiting.length === 0, r.data);
  check('and the bill printer counts as connected', (await A.get('/api/print-jobs/helper')).data.bill === 1);
  r = await A.post('/api/print-jobs/bill', { ...bill, paper: '70mm' });
  check('an unknown paper width is refused', r.status === 400, r);
  r = await A.post('/api/print-jobs/bill', { paper: '58mm' });
  check('an empty bill is refused', r.status === 400, r);
  r = await A.post('/api/print-jobs/bill', bill);
  check('the bill is queued', r.status === 201 && Number.isInteger(r.data.id), r);
  const billId = r.data.id;
  r = await H.get('/api/helper/jobs?serves=bill');
  const bj = r.data.waiting.find(j => j.id === billId);
  check('the helper is offered it with the page to open and the paper width', bj && bj.kind === 'bill' && bj.page === `/helper-print/${billId}` && bj.paper_mm === 80 && bj.ticket.table === 'Table 5' && !('html' in bj), r.data);
  check('the kitchen screens never list it', !(await A.get('/api/print-jobs')).data.waiting.some(j => j.id === billId) && !(await A.get(`/api/print-jobs?kitchen_id=${job.kitchen_id ?? ''}`)).data.recent.some(j => j.id === billId));
  r = await H.get(`/api/helper/jobs/${billId}/bill`);
  check('the helper page reads the bill', r.status === 200 && r.data.classic.totals.total === 105, r);
  r = await H.get(`/api/helper/jobs/${job.id}/bill`);
  check('a kitchen ticket is not a bill', r.status === 404, r);
  r = await A.get('/api/helper/jobs/' + billId + '/bill');
  check('only the helper reads it', r.status === 403, r);
  await H.post(`/api/helper/jobs/${billId}/claim`);
  await H.post(`/api/helper/jobs/${billId}/printed`);
  r = await A.get(`/api/print-jobs/bill/${billId}`);
  check('the waiter can see it was printed', r.status === 200 && r.data.status === 'printed', r);
  r = await A.get(`/api/print-jobs/bill/${job.id}`);
  check('a kitchen ticket is not a bill here either', r.status === 404, r);

  r = await H.get('/api/helper/sample-bill?paper=58mm');
  check('the helper can ask for a sample bill to test the bill printer', r.status === 200 && r.data.page === '/helper-print/sample-58' && r.data.paper_mm === 58, r);
  r = await H.get('/api/helper/jobs/sample-58/bill');
  check('the bill page reads the sample bill, with the restaurant\'s own details', r.status === 200 && r.data.paper === '58mm' && r.data.classic.totals.total > 0 && r.data.classic.items.length === 2 && r.data.classic.header.name, r);
  r = await H.get('/api/helper/jobs/sample-99/bill');
  check('only the two paper widths exist', r.status === 404 || r.status === 400, r);
  r = await A.get('/api/helper/sample-bill');
  check('only the helper asks for it', r.status === 403, r);

  // the installer: offered for download and as an update, and only while the plan includes the print helper
  const fs = require('fs');
  const path = require('path');
  r = await A.get('/api/print-helper/info');
  check('no installer on the server yet', r.status === 200 && r.data.available === false, r);
  r = await A.get('/api/print-helper/download');
  check('and nothing to download', r.status === 404, r);
  const dir = path.join(process.env.DATA_DIR, 'helper');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'POS Print Helper Setup 1.0.0.exe'), 'old');
  fs.writeFileSync(path.join(dir, 'POS Print Helper Setup 1.2.0.exe'), 'newest-installer');
  r = await A.get('/api/print-helper/info');
  check('the newest installer is the one offered', r.status === 200 && r.data.available && r.data.version === '1.2.0', r);
  r = await A.get('/api/print-helper/download');
  check('the admin can download it', r.status === 200, r.status);
  r = await H.get('/api/helper/update?version=1.0.0');
  check('an old helper is told there is an update', r.status === 200 && r.data.available === true && r.data.version === '1.2.0', r);
  r = await H.get('/api/helper/update?version=1.2.0');
  check('a current helper is not', r.status === 200 && r.data.available === false, r);
  r = await H.get('/api/helper/update/file');
  check('the helper can fetch the update', r.status === 200, r.status);
  r = await new Client(base).get('/api/print-helper/download');
  check('nobody else can download it', r.status === 401 || r.status === 403, r.status);

  const R = new Client(base);
  await t.rootLogin(R);
  const restaurant = `/api/root/restaurants/${t.S.shopId}`;
  await R.patch(restaurant, { features: { 'print.helper': false } });
  r = await H.get('/api/helper/config');
  check('with the print helper off in the plan the helper stops working', r.status === 403 && r.data.code === 'feature_disabled', r);
  r = await A.post('/api/auth/pairing-code', { role_lock: 'printer' });
  check('no code can be made for a new helper', r.status === 403 && r.data.code === 'feature_disabled', r);
  r = await A.get('/api/print-helper/download');
  check('and the installer is not offered', r.status === 403, r);
  r = await A.post('/api/auth/pairing-code', { role_lock: 'waiter' });
  check('staff codes are not affected', r.status === 200, r);
  await R.patch(restaurant, { features: { 'print.helper': true } });
  r = await H.get('/api/helper/config');
  check('switching it back on lets the helper carry on', r.status === 200, r);
  fs.rmSync(dir, { recursive: true, force: true });

  r = await A.get('/api/auth/devices');
  const dev = r.data.find(d => d.role_lock === 'printer');
  check('the helper shows in the device list', !!dev && dev.name === 'Kitchen PC', r.data);
  r = await A.del(`/api/auth/devices/${dev.id}`);
  check('the admin removes the helper', r.status === 200, r);
  r = await H.get('/api/helper/jobs');
  check('a removed helper is cut off', r.status === 401, r);

  const order = (await A.get('/api/orders/table/T5')).data;
  if (order && order.id) await A.patch(`/api/orders/${order.id}/cancel`);
  await A.put('/api/settings', { kitchen_output: 'screen' });
};
