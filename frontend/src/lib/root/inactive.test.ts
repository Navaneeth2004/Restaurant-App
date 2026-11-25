import { isInactive, matchesFilter } from './inactive';

const now = Date.parse('2026-06-01T00:00:00Z');
const ago = (days: number): string => new Date(now - days * 86_400_000).toISOString();
const r = (over: Partial<Parameters<typeof isInactive>[0]> = {}) => ({ status: 'active', last_seen_at: ago(1), created_at: ago(300), ...over });

test('inactive means an active restaurant with no device seen for 60 days or more', () => {
  expect(isInactive(r({ last_seen_at: ago(59) }), now)).toBe(false);
  expect(isInactive(r({ last_seen_at: ago(60) }), now)).toBe(true);
  expect(isInactive(r({ last_seen_at: ago(200) }), now)).toBe(true);
});

test('never seen counts from the day it was created; closed and suspended ones are not "inactive"', () => {
  expect(isInactive(r({ last_seen_at: null, created_at: ago(10) }), now)).toBe(false);
  expect(isInactive(r({ last_seen_at: null, created_at: ago(90) }), now)).toBe(true);
  expect(isInactive(r({ status: 'closed', last_seen_at: ago(200) }), now)).toBe(false);
});

test('the list filter handles all, a status and inactive', () => {
  const old = r({ last_seen_at: ago(100) });
  expect(matchesFilter(old, 'all', now)).toBe(true);
  expect(matchesFilter(old, 'inactive', now)).toBe(true);
  expect(matchesFilter(old, 'active', now)).toBe(true);
  expect(matchesFilter(r({ status: 'closed' }), 'closed', now)).toBe(true);
  expect(matchesFilter(r(), 'closed', now)).toBe(false);
});
