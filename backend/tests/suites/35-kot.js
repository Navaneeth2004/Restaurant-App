'use strict';
/** Suite: kitchen order tickets (KOT) */
module.exports = async (t) => {
  const { check } = t;
  const A = t.S.shopA;
  const menu = await A.get('/api/menu');
  const wings = menu.data.find(m => m.name === 'Crispy Wings');
  const fries = menu.data.find(m => m.name !== 'Crispy Wings');
  const line = (m, quantity = 1, note = '') => ({ menu_item_id: m.id, name: m.name, price: m.price, quantity, note });
  const waiting = async () => (await A.get('/api/print-jobs')).data.waiting;
  let r;

  console.log('\n[kitchen order tickets (KOT)]');
  await A.post('/api/orders', { table_id: 'T1', items: [line(wings)] });
  check('no ticket is made while the output is the kitchen screen', (await waiting()).length === 0);
  await A.patch(`/api/orders/${(await A.get('/api/orders/table/T1')).data.id}/cancel`);

  r = await A.put('/api/settings', { kitchen_output: 'paper' });
  check('an unknown output is refused', r.status === 400, r);
  r = await A.put('/api/settings', { kot_paper_mm: '70' });
  check('an unknown paper width is refused', r.status === 400, r);
  r = await A.put('/api/settings', { kitchen_output: 'kot' });
  check('the owner chooses printed tickets', r.status === 200, r);

  await A.post('/api/orders', { table_id: 'T1', items: [line(wings, 2, 'less spicy')] });
  let list = await waiting();
  check('a new order makes a NEW ticket', list.length === 1 && list[0].kind === 'new' && list[0].ticket.table === 'Table 1', list);
  check('with the items and the note', list[0].ticket.items[0].quantity === 2 && list[0].ticket.items[0].note === 'less spicy', list[0]);

  await A.post('/api/orders', { table_id: 'T1', items: [line(fries)] });
  list = await waiting();
  check('more items make an ADD-ON ticket with only the new items', list.length === 2 && list[1].kind === 'added' && list[1].ticket.items.length === 1, list);

  const order = (await A.get('/api/orders/table/T1')).data;
  await A.patch(`/api/orders/${order.id}/cancel-item`, { item_id: order.items.find(i => i.name === fries.name).id });
  list = await waiting();
  check('a cancelled item makes a CANCELLED ticket', list.length === 3 && list[2].kind === 'cancelled' && list[2].ticket.items[0].name === fries.name, list);

  r = await A.post('/api/orders/move-table', { from_table_id: 'T1', to_table_id: 'T2' });
  list = await waiting();
  check('a table change makes a MOVED ticket for the new table', list.length === 4 && list[3].kind === 'moved' && list[3].ticket.table === 'Table 2' && list[3].ticket.from === 'Table 1', list);

  r = await A.put('/api/print-jobs/rules', { kind: 'moved', on: false });
  check('the kitchen switches a ticket kind off', r.status === 200 && r.data.moved === false && r.data.new === true, r);
  await A.post('/api/orders/move-table', { from_table_id: 'T2', to_table_id: 'T1' });
  check('a ticket kind that is switched off is not made (the move still happened)', (await waiting()).length === 4 && (await A.get('/api/tables')).data.find(x => x.id === 'T1').status === 'occupied');

  const first = list[0];
  r = await A.post(`/api/print-jobs/${first.id}/claim`);
  check('a screen takes a ticket', r.status === 200 && r.data.status === 'claimed', r);
  r = await A.post(`/api/print-jobs/${first.id}/claim`);
  check('a second screen cannot take it', r.status === 409, r);
  check('a taken ticket is no longer waiting', (await waiting()).length === 3);
  r = await A.post(`/api/print-jobs/${first.id}/printed`);
  check('it is reported printed', r.status === 200);
  r = await A.post(`/api/print-jobs/${list[1].id}/claim`);
  r = await A.post(`/api/print-jobs/${list[1].id}/failed`, { error: 'Printer is off' });
  const recent = (await A.get('/api/print-jobs')).data.recent;
  check('a failed ticket keeps its reason', recent.find(j => j.id === list[1].id).status === 'failed' && recent.find(j => j.id === list[1].id).error === 'Printer is off', recent);
  r = await A.get('/api/print-jobs/problems');
  check('the waiter is told about the ticket that did not print', r.status === 200 && r.data.some(j => j.id === list[1].id && j.status === 'failed' && j.ticket.table_id), r.data);
  check('a ticket that printed is not a problem', !r.data.some(j => j.id === first.id), r.data);
  r = await A.post(`/api/print-jobs/problems/${list[1].id}/reprint`);
  check('the waiter prints it again', r.status === 201 && r.data.duplicate === true, r);
  r = await A.get('/api/print-jobs/problems');
  check('once printed again the failure is no longer shown', !r.data.some(j => j.id === list[1].id), r.data);
  r = await A.post(`/api/print-jobs/${list[1].id}/reprint`);
  check('a reprint is a new waiting ticket marked DUPLICATE', r.status === 201 && r.data.duplicate === true && r.data.status === 'pending', r);

  // a ticket nobody has taken printed nothing: "print again" must not add a second copy
  const untouched = (await waiting())[0];
  const countBefore = (await waiting()).length;
  r = await A.post(`/api/print-jobs/problems/${untouched.id}/reprint`);
  check('print again on a ticket no printer took returns that same ticket, not a copy', r.status === 201 && r.data.id === untouched.id && r.data.duplicate === false, r);
  check('and adds nothing to the queue', (await waiting()).length === countBefore);
  const broken = (await waiting())[1];
  await A.post(`/api/print-jobs/${broken.id}/claim`);
  await A.post(`/api/print-jobs/${broken.id}/failed`, { error: 'Paper out' });
  r = await A.get('/api/print-jobs/problems');
  check('the waiter is told when no printer is connected', r.data.some(j => j.id === broken.id && j.printer_online === false), r.data);
  await A.get('/api/print-jobs?printing=1');
  r = await A.get('/api/print-jobs/problems');
  check('a kitchen screen that prints counts as a printer', r.data.some(j => j.id === broken.id && j.printer_online === true), r.data);

  r = await A.put('/api/print-jobs/rules', { kind: 'sound', on: true });
  check('an unknown ticket kind is refused', r.status === 400, r);
  r = await A.get('/api/print-jobs/rules?kitchen_id=99999');
  check('rules of a kitchen that does not exist are refused', r.status === 404, r);

  r = await A.get('/api/print-jobs?kitchen_id=99999');
  check('another kitchen sees none of these tickets', r.status === 200 && r.data.waiting.length === 0 && r.data.recent.length === 0, r.data);
  const before = (await waiting()).length;
  await A.put('/api/settings', { kitchen_output: 'screen' });
  await A.post('/api/orders', { table_id: 'T3', items: [line(wings)] });
  check('switching back to the screen stops new tickets', (await waiting()).length === before);

  // two kitchens: one uses printed tickets, one does not
  const food = (await A.post('/api/kitchens', { name: 'Food' })).data;
  const drinks = (await A.post('/api/kitchens', { name: 'Drinks' })).data;
  await A.put('/api/settings', { kitchen_output: 'kot' });
  r = await A.patch(`/api/kitchens/${drinks.id}/kot`, { enabled: false });
  check('the admin switches a kitchen off for tickets', r.status === 200 && (await A.get('/api/kitchens')).data.find(k => k.id === drinks.id).kot_enabled === 0, r);
  await A.post('/api/orders', { table_id: 'T4', items: [{ ...line(wings), kitchen_id: food.id }, { ...line(fries), kitchen_id: drinks.id }] });
  r = await A.get(`/api/print-jobs?kitchen_id=${food.id}`);
  check('the kitchen that uses tickets gets its own items', r.data.waiting.length === 1 && r.data.waiting[0].ticket.items.length === 1 && r.data.waiting[0].ticket.items[0].name === wings.name, r.data);
  r = await A.get(`/api/print-jobs?kitchen_id=${drinks.id}`);
  check('the kitchen that does not use tickets gets none', r.data.waiting.length === 0 && r.data.recent.length === 0, r.data);
  await A.put('/api/print-jobs/rules', { kitchen_id: food.id, kind: 'added', on: false });
  r = await A.get(`/api/print-jobs/rules?kitchen_id=${food.id}`);
  check('a ticket kind is switched off for one kitchen only', r.data.added === false && r.data.new === true, r.data);
  r = await A.get('/api/print-jobs/rules');
  check('and the default list is untouched', r.data.added === true, r.data);
};
