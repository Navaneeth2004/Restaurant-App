import { clearReads, isCacheable, loadRead, saveRead } from './read-cache';

test('only the floor and kitchen screens are kept', () => {
  for (const p of ['/menu', '/tables', '/orders/active', '/orders/kitchen', '/orders/table/T1/all', '/settings', '/kitchens', '/auth/features']) expect(isCacheable(p)).toBe(true);
});

test('admin, reports, exports, backups and the bill are never kept', () => {
  for (const p of ['/admin/devices', '/reports/summary', '/export/orders', '/backup', '/inventory/analytics', '/orders/log/deleted', '/auth/admin/verify', '/staff', '/root/overview']) expect(isCacheable(p)).toBe(false);
});

test('an answer is returned for the same path and query only', async () => {
  await saveRead('/orders/table/T1/all', undefined, [{ id: 'o1' }]);
  await saveRead('/menu', { a: 1, b: 2 }, ['x']);
  expect(await loadRead('/orders/table/T1/all', undefined)).toEqual([{ id: 'o1' }]);
  expect(await loadRead('/menu', { b: 2, a: 1 })).toEqual(['x']);
  expect(await loadRead('/menu', { a: 1 })).toBeUndefined();
  expect(await loadRead('/orders/table/T2/all', undefined)).toBeUndefined();
});

test('clearing forgets everything', async () => {
  await saveRead('/menu', undefined, ['x']);
  await clearReads();
  expect(await loadRead('/menu', undefined)).toBeUndefined();
});
