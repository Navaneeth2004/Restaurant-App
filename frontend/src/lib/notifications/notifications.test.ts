import type { NotificationItem } from 'types/core/notifications';
import { badgeText, pollPercent, popupFor } from './notifications';

const item = (id: number, over: Partial<NotificationItem> = {}): NotificationItem =>
  ({ id, kind: 'message', title: `n${id}`, body: '', popup: false, created_at: '2026-01-01T00:00:00Z', read: false, poll: null, ...over });

test('the badge shows nothing for zero, the number up to nine and "9+" after', () => {
  expect(badgeText(0)).toBeNull();
  expect(badgeText(-1)).toBeNull();
  expect(badgeText(3)).toBe('3');
  expect(badgeText(9)).toBe('9');
  expect(badgeText(10)).toBe('9+');
});

test('only an admin gets the full-screen pop-up, and only for an unread one', () => {
  const items = [item(3, { popup: true, read: true }), item(2), item(1, { popup: true })];
  expect(popupFor(items, true)?.id).toBe(1);
  expect(popupFor(items, false)).toBeNull();
  expect(popupFor([item(1, { popup: true, read: true })], true)).toBeNull();
  expect(popupFor([], true)).toBeNull();
});

test('poll percentages are whole numbers and never divide by zero', () => {
  expect(pollPercent(1, 3)).toBe(33);
  expect(pollPercent(2, 3)).toBe(67);
  expect(pollPercent(0, 0)).toBe(0);
});
