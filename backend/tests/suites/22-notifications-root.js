'use strict';
/** Suite: notifications written in the root console (audience, read marks, polls, realtime) */
const ioc = require('socket.io-client');
const { makeRestaurant, PASSWORD } = require('../helpers');

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[notifications: updates, messages, polls]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '22');
  const Y = await makeRestaurant(t, R, '23', '1357');
  const send = (body) => R.post('/api/root/notifications', body);
  const titles = (res) => res.data.items.map(i => i.title);

  r = await X.A.get('/api/notifications');
  check('a new restaurant has a welcome notice: unread, pop-up, names the plan',
    r.status === 200 && r.data.unread === 1 && r.data.items[0].popup === true && /Trial/.test(r.data.items[0].body), r.data);

  r = await send({ kind: 'update', title: 'New release', body: 'Faster bills', audience: { type: 'restaurants', values: [X.id] } });
  check('root sends an update to one restaurant', r.status === 201 && r.data.recipients === 1 && r.data.audience === '1 restaurant', r);
  const updateId = r.data.id;
  r = await X.A.get('/api/notifications');
  check('that restaurant sees it (sender is not shown)', titles(r).includes('New release') && !JSON.stringify(r.data).includes('root@'), r.data);
  r = await Y.A.get('/api/notifications');
  check('another restaurant does not', !titles(r).includes('New release'), r.data);

  r = await X.A.post('/api/notifications/read', { ids: [updateId] });
  r = await X.A.get('/api/notifications');
  check('reading marks it read for that restaurant only', r.data.unread === 1 && r.data.items.find(i => i.id === updateId).read === true, r.data);
  r = await X.A.post('/api/notifications/read', { all: true });
  r = await X.A.get('/api/notifications');
  check('"mark all read" clears the badge', r.data.unread === 0, r.data);

  r = await send({ kind: 'poll', title: 'Pick one', options: ['A'], audience: { type: 'all' } });
  check('a poll needs 2 to 6 options', r.status === 400, r);
  r = await send({ kind: 'poll', title: 'Pick one', options: ['1', '2', '3', '4', '5', '6', '7'], audience: { type: 'all' } });
  check('more than 6 options refused', r.status === 400, r);
  r = await send({ kind: 'update', title: '', body: 'x', audience: { type: 'all' } });
  check('a title is required', r.status === 400, r);
  r = await send({ kind: 'update', title: 'x', body: 'x', audience: { type: 'plans', values: ['nope'] } });
  check('an unknown subscription is refused', r.status === 400, r);
  r = await send({ kind: 'update', title: 'x', body: 'x', audience: { type: 'restaurants', values: [] } });
  check('an empty audience is refused', r.status === 400, r);
  r = await send({ kind: 'update', title: 'Trial news', body: 'Only trial', audience: { type: 'plans', values: ['trial'] } });
  check('a notice for a subscription reaches its restaurants', r.status === 201 && r.data.audience === 'Subscriptions: trial' && r.data.recipients >= 2, r);

  r = await send({ kind: 'poll', title: 'Which day?', options: ['Monday', 'Friday'], audience: { type: 'all' } });
  const pollId = r.data.id;
  r = await X.A.get('/api/notifications');
  const open = r.data.items.find(i => i.id === pollId);
  check('before voting there are no results', open.poll.results === null && open.poll.my_vote === null && !open.poll.closed, open);
  r = await X.A.post(`/api/notifications/${pollId}/vote`, { option: 5 });
  check('a bad option is refused', r.status === 400, r);
  r = await X.A.post(`/api/notifications/${pollId}/vote`, { option: 1 });
  check('an admin votes and then sees the results', r.status === 200 && r.data.poll.my_vote === 1 && r.data.poll.results[1].votes === 1, r);
  r = await X.A.post(`/api/notifications/${pollId}/vote`, { option: 0 });
  check('the vote can be changed', r.data.poll.my_vote === 0 && r.data.poll.results[0].votes === 1 && r.data.poll.results[1].votes === 0, r.data);
  r = await Y.A.post(`/api/notifications/${pollId}/vote`, { option: 0 });
  check('each restaurant has its own vote', r.data.poll.results[0].votes === 2, r.data);

  await X.A.post('/api/staff', { name: 'Wally', pin: '5937', role: 'waiter', admin_pin: X.pin });
  const W = new Client(base);
  await W.post('/api/auth/owner/login', { email: X.email, password: PASSWORD });
  await W.post('/api/staff/verify', { pin: '5937' });
  r = await W.get('/api/notifications');
  check('a waiter sees the bell', r.status === 200 && r.data.items.length > 0, r);
  r = await W.post(`/api/notifications/${pollId}/vote`, { option: 1 });
  check('a waiter cannot vote', r.status === 403 && r.data.code === 'forbidden', r);

  r = await R.get(`/api/root/notifications/${pollId}`);
  const names = r.data.poll.voters.map(v => `${v.restaurant}:${v.option}`).sort();
  check('root sees live counts and who voted what', r.data.poll.counts[0].votes === 2 && names.includes('Shop 22:Monday') && names.includes('Shop 23:Monday'), r.data);
  r = await R.get('/api/root/notifications');
  check('the root list shows what was sent, not automatic notices', r.data.some(n => n.id === pollId) && !r.data.some(n => /Welcome/.test(n.title)), r.data.map(n => n.title));
  r = await R.post(`/api/root/notifications/${pollId}/close-poll`);
  check('root closes the poll', r.status === 200 && r.data.poll.closed === true, r);
  r = await X.A.post(`/api/notifications/${pollId}/vote`, { option: 1 });
  check('a closed poll takes no more votes', r.status === 409, r);
  r = await W.get('/api/notifications');
  check('results show to everybody once it is closed', r.data.items.find(i => i.id === pollId).poll.results[0].votes === 2, r.data);
  r = await R.post(`/api/root/notifications/${updateId}/close-poll`);
  check('only a poll can be closed', r.status === 400, r);

  await new Promise((resolve) => {
    const sock = ioc(base, { extraHeaders: { cookie: X.A.cookieHeader() }, transports: ['websocket'] });
    let got = false;
    sock.on('notifications_updated', () => { got = true; });
    sock.on('connect_error', resolve);
    sock.on('connect', () => sock.emit('join_staff', { staffId: X.login.id, sessionToken: X.login.sessionToken }, async (ack) => {
      await send({ kind: 'message', title: 'Live', body: 'now', audience: { type: 'restaurants', values: [X.id] } });
      setTimeout(() => { check('the staff screen is told live', ack.ok === true && got); sock.close(); resolve(); }, 400);
    }));
  });
};
