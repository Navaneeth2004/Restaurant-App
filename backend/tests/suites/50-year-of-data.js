'use strict';
/** Suite: a year of busy trade (about 45,000 bills) with photos: a server copy is taken, the restaurant is put back from it, nothing is lost and it is quick enough */
const fs = require('fs');
const os = require('os');
const path = require('path');
const cfg = require('../../src/config/env');
const ctx = require('../../src/db/context');
const db = require('../../src/db/tenant');
const nightly = require('../../src/services/backup/nightly');
const { makeRestaurant } = require('../helpers');

const BILLS = 45000;
const count = (rid, sql) => ctx.run({ restaurantId: rid }, () => db.prepare(sql).get().c);

module.exports = async (t) => {
  const { base, check, Client } = t;
  console.log('\n[a year of data: copy and restore]');
  cfg.BACKUP_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'pos-year-'));
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '50');

  ctx.run({ restaurantId: X.id }, () => {
    const order = db.prepare("INSERT INTO orders (id, table_id, status, created_at, total, payment_method, order_type) VALUES (?, 'T1', 'closed', ?, ?, 'cash', 'dine_in')");
    const item = db.prepare('INSERT INTO order_items (order_id, menu_item_id, name, price, quantity) VALUES (?, 1, ?, ?, ?)');
    const year = Date.UTC(2025, 0, 1);
    db.transaction(() => {
      for (let i = 0; i < BILLS; i++) {
        const id = `year-${i}`;
        order.run(id, new Date(year + Math.floor(i / BILLS * 364 * 86400000)).toISOString(), 300 + (i % 400));
        for (let k = 0; k < 3; k++) item.run(id, `Dish ${k}`, 100 + k, 1 + (i % 3));
      }
    })();
  });
  const orders = count(X.id, 'SELECT COUNT(*) AS c FROM orders');
  const items = count(X.id, 'SELECT COUNT(*) AS c FROM order_items');
  check('a year of bills is in the database', orders >= BILLS && items >= BILLS * 3, { orders, items });

  const uploads = path.join(cfg.FILES_DIR, X.id, 'uploads');
  fs.mkdirSync(uploads, { recursive: true });
  fs.writeFileSync(path.join(uploads, 'dish.jpg'), Buffer.alloc(200000, 7));

  let started = Date.now();
  let r = await R.post('/api/root/backups/run', {});
  const copyMs = Date.now() - started;
  check('the server copy is taken', r.status === 200 && r.data.count === 1 && r.data.size_mb > 1, r.data);
  check('and it is quick enough (under a minute)', copyMs < 60000, copyMs);

  ctx.run({ restaurantId: X.id }, () => db.prepare("DELETE FROM order_items WHERE order_id LIKE 'year-1%'").run());
  ctx.run({ restaurantId: X.id }, () => db.prepare("DELETE FROM orders WHERE id LIKE 'year-1%'").run());
  check('some of the data is lost afterwards', count(X.id, 'SELECT COUNT(*) AS c FROM orders') < orders);

  const name = nightly.finished(cfg.BACKUP_DIR)[0];
  started = Date.now();
  r = await R.post(`/api/root/restaurants/${X.id}/restore-backup`, { copy: name });
  const restoreMs = Date.now() - started;
  check('restoring the copy works', r.status === 200, r);
  check('and is quick enough (under a minute)', restoreMs < 60000, restoreMs);
  check('every bill and every line is back', count(X.id, 'SELECT COUNT(*) AS c FROM orders') === orders && count(X.id, 'SELECT COUNT(*) AS c FROM order_items') === items);
  check('the database is not damaged', ctx.run({ restaurantId: X.id }, () => db.prepare('PRAGMA integrity_check').get().integrity_check) === 'ok');
  check('the photos are still there', fs.existsSync(path.join(uploads, 'dish.jpg')));

  fs.rmSync(cfg.BACKUP_DIR, { recursive: true, force: true });
};
