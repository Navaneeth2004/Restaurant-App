'use strict';
/** Suite: notices the system writes itself (plan, ticket, screen switch, plan-end reminders) and the "notifications" switch */
const { makeRestaurant } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[notifications: automatic notices]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '24');
  const restaurant = `/api/root/restaurants/${X.id}`;
  const count = async (title) => (await X.A.get('/api/notifications')).data.items.filter(i => i.title === title).length;
  const DAY = 86400000;

  await R.patch(restaurant, { plan: 'standard' });
  r = await X.A.get('/api/notifications');
  check('changing the plan writes a notice that names it', r.data.items.some(i => i.title === 'Your plan was changed' && /Standard/.test(i.body)), r.data);
  await R.patch(restaurant, { notes: 'private' });
  check('other edits write nothing', await count('Your plan was changed') === 1);

  r = await X.A.post('/api/bug-report', { title: 'Printer jams', description: 'It jams' });
  const ticketId = r.data.ticket_id;
  await R.patch(`/api/root/tickets/${ticketId}`, { status: 'resolved', root_note: 'internal secret words' });
  r = await X.A.get('/api/notifications');
  check('resolving a ticket tells the restaurant, never with the private note',
    r.data.items.some(i => i.title === `Ticket #${ticketId} was resolved`) && !JSON.stringify(r.data).includes('internal secret'), r.data);
  await R.patch(`/api/root/tickets/${ticketId}`, { status: 'resolved', root_note: 'again' });
  check('saving it again does not repeat the notice', await count(`Ticket #${ticketId} was resolved`) === 1);

  await R.put('/api/root/features/export.gstr9', { off: true, message: 'fixing' });
  r = await X.A.get('/api/notifications');
  check('a screen switch writes a notice naming the feature', r.data.items.some(i => i.title === 'Feature change' && /GSTR-9 annual return is switched off/.test(i.body)), r.data);
  await R.put('/api/root/features/export.gstr9', { off: false, notify: false });
  check('"notify" off keeps the switch quiet', await count('Feature change') === 1);

  await R.put('/api/root/features/notifications', { off: true, notify: false });
  r = await X.A.get('/api/notifications');
  check('root can switch notifications off', r.status === 403 && r.data.code === 'feature_disabled', r);
  await R.put('/api/root/features/notifications', { off: false, notify: false });

  await R.patch(restaurant, { trial_ends_at: new Date(Date.now() + 2 * DAY).toISOString() });
  await X.A.get('/api/notifications');
  check('a reminder is written when the plan is near its end, once', await count('Your plan ends soon') === 1);
  await R.patch(restaurant, { trial_ends_at: new Date(Date.now() + DAY / 2).toISOString() });
  check('the 1-day reminder is a new notice', await count('Your plan ends soon') === 2);
  await R.patch(restaurant, { trial_ends_at: new Date(Date.now() - DAY).toISOString() });
  await X.A.get('/api/notifications');
  check('"plan ended" is written once', await count('Your plan has ended') === 1);
  await R.patch(restaurant, { trial_ends_at: null });
  const before = (await X.A.get('/api/notifications')).data.items.length;
  check('no end date, no reminders', (await X.A.get('/api/notifications')).data.items.length === before);
};
