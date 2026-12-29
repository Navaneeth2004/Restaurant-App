import { enqueue, listQueue, newRequestId, patchItem, removeItem, subscribeQueue, type QueueItem } from './queue';

const order = (id: string, createdAt: number): QueueItem => ({
  kind: 'order', id, tableId: 'T1', tableLabel: 'Table 1', createdAt, status: 'pending', attempts: 0, sessionId: null, force: false,
  items: [{ menu_item_id: 1, name: 'Tea', price: 10, quantity: 2, note: '' }],
});

afterEach(async () => { for (const i of await listQueue()) await removeItem(i.id); });

test('entries come back oldest first', async () => {
  await enqueue(order('b', 20));
  await enqueue(order('a', 10));
  expect((await listQueue()).map(i => i.id)).toEqual(['a', 'b']);
});

test('saving the same id twice keeps one entry', async () => {
  await enqueue(order('a', 10));
  await enqueue(order('a', 10));
  expect(await listQueue()).toHaveLength(1);
});

test('patch changes only what is given, and listeners hear about every change', async () => {
  const heard = jest.fn();
  const off = subscribeQueue(heard);
  await enqueue(order('a', 10));
  await patchItem('a', { status: 'attention', reason: 'Table 1 changed' });
  const [item] = await listQueue();
  expect(item.status).toBe('attention');
  expect(item.reason).toBe('Table 1 changed');
  expect(item.kind === 'order' && item.items[0].quantity).toBe(2);
  await removeItem('a');
  expect(heard).toHaveBeenCalledTimes(3);
  off();
});

test('patching something that is gone does nothing', async () => {
  await patchItem('missing', { status: 'attention' });
  expect(await listQueue()).toHaveLength(0);
});

test('request ids are long enough for the server and never repeat', () => {
  const ids = new Set(Array.from({ length: 200 }, newRequestId));
  expect(ids.size).toBe(200);
  expect([...ids].every(i => i.length >= 8 && i.length <= 64)).toBe(true);
});
