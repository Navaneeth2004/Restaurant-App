'use strict';
/** Suite: daily closing report by email */
const closing = require('../../src/services/reports/closing-email');

module.exports = async (t) => {
  const { check, mailer } = t;
  const A = t.S.shopA;
  const sentToday = () => mailer.outbox.filter(m => /Daily closing report/.test(m.subject)).length;
  let r;

  console.log('\n[daily closing report email]');
  r = await A.put('/api/settings', { report_email_time: '25:00' });
  check('a bad time is refused', r.status === 400, r);
  r = await A.put('/api/settings', { report_email_to: 'not-an-email' });
  check('a bad address is refused', r.status === 400, r);
  r = await A.put('/api/settings', { report_email_enabled: 'maybe' });
  check('the switch must be true or false', r.status === 400, r);

  await closing.runDue();
  check('nothing is sent while the report is off', sentToday() === 0);

  r = await A.put('/api/settings', { report_email_enabled: 'true', report_email_time: '00:00', tz_offset_min: '0' });
  check('the owner turns it on', r.status === 200, r);
  r = await A.get('/api/settings');
  check('the "last sent" marker is never sent to the browser', !('report_last_sent' in r.data));

  check('one report is sent when it is due', (await closing.runDue()) === 1 && sentToday() === 1);
  const mail = mailer.outbox.filter(m => /Daily closing report/.test(m.subject)).pop();
  check('it goes to the owner and shows the day', mail.to === 'owner41@test.example' && /Bills: \d+/.test(mail.text), mail);
  check('and only once a day', (await closing.runDue()) === 0 && sentToday() === 1);

  r = await A.post('/api/reports/daily-email/test');
  check('"send me a test" sends it again at once', r.status === 200 && r.data.sent_to === 'owner41@test.example' && sentToday() === 2, r);

  r = await A.put('/api/settings', { report_email_to: 'accounts@test.example' });
  r = await A.post('/api/reports/daily-email/test');
  check('a chosen address is used', r.data.sent_to === 'accounts@test.example', r);
};
