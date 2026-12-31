'use strict';
const db = require('../../db/tenant');

const put = (s) => db.prepare(`INSERT INTO push_subscriptions (endpoint, staff_id, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?)
  ON CONFLICT(endpoint) DO UPDATE SET staff_id = excluded.staff_id, p256dh = excluded.p256dh, auth = excluded.auth`).run(s.endpoint, s.staffId, s.p256dh, s.auth, s.at);
const remove = (endpoint) => db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
const ofStaff = (staffId) => db.prepare('SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE staff_id = ?').all(staffId);
const countOf = (staffId) => db.prepare('SELECT COUNT(*) AS c FROM push_subscriptions WHERE staff_id = ?').get(staffId).c;

module.exports = { put, remove, ofStaff, countOf };
