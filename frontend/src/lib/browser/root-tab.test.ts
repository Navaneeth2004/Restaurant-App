import { clearRootTab, ensureRootTab, readRootTab } from './root-tab';

beforeEach(() => clearRootTab());

test('a new tab has no id until the login asks for one', () => {
  expect(readRootTab()).toBeNull();
});
test('the id is made once, looks like 32 hex characters and is kept for this tab', () => {
  const id = ensureRootTab();
  expect(id).toMatch(/^[a-f0-9]{32}$/);
  expect(ensureRootTab()).toBe(id);
  expect(readRootTab()).toBe(id);
});
test('clearing forgets it, and the next one is different', () => {
  const id = ensureRootTab();
  clearRootTab();
  expect(readRootTab()).toBeNull();
  expect(ensureRootTab()).not.toBe(id);
});
