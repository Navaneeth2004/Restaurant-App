'use strict';
/** Suite: advanced analytics and its two switches (Analytics, Advanced analytics) */
module.exports = async (t) => {
  const { base, check, Client, S, tz } = t;
  const C = S.C;
  const advanced = `/api/reports/advanced${tz}`;
  let r;

  console.log('\n[advanced analytics]');
  r = await C.get(advanced);
  check('advanced report: 30 days by default, compared with the period before', r.status === 200 && r.data.period.days === 30
    && r.data.previous.to < r.data.period.from && r.data.current.visits >= 1 && Array.isArray(r.data.heatmap) && r.data.payments.length >= 1, r.data);
  r = await C.get(`${advanced}&from=2026-02-01&to=2026-01-01`);
  check('an inverted range is refused', r.status === 400, r);
  r = await C.get(`${advanced}&from=2020-01-01&to=2026-01-01`);
  check('a range over a year is refused', r.status === 400, r);

  const R = new Client(base);
  await R.post('/api/root/login', { phone: '9999900000', password: 'rootpassword1' });
  await R.put('/api/root/features/reports.analytics_advanced', { off: true, message: 'Advanced is off' });
  r = await C.get(advanced);
  check('advanced switched off -> refused', r.status === 403 && r.data.code === 'feature_disabled', r);
  r = await C.get(`/api/reports/revenue${tz}`);
  check('basic analytics still works without advanced', r.status === 200, r);
  await R.put('/api/root/features/reports.analytics_advanced', { off: false });

  await R.put('/api/root/features/reports.analytics', { off: true });
  r = await C.get(advanced);
  check('Analytics off -> advanced is off too', r.status === 403, r);
  r = await C.get(`/api/reports/revenue${tz}`);
  check('Analytics off -> basic refused', r.status === 403, r);
  await R.put('/api/root/features/reports.analytics', { off: false });
  r = await C.get(advanced);
  check('both back on', r.status === 200, r);
};
