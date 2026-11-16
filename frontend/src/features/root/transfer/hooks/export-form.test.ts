import { EMPTY_EXPORT, exportFileName, exportProblem } from './export-form';

const form = (over: Partial<typeof EMPTY_EXPORT> = {}) => ({ ...EMPTY_EXPORT, password: 'pw', ...over });

test('the root password is always needed', () => {
  expect(exportProblem(EMPTY_EXPORT)).toMatch(/password/);
  expect(exportProblem(form())).toBeNull();
});
test('encryption is optional; when used the passphrase must be long enough and typed twice', () => {
  expect(exportProblem(form({ passphrase: 'short', confirm: 'short' }))).toMatch(/at least 8/);
  expect(exportProblem(form({ passphrase: 'long enough', confirm: 'different' }))).toMatch(/do not match/);
  expect(exportProblem(form({ passphrase: 'long enough', confirm: 'long enough' }))).toBeNull();
});
test('an encrypted file gets the .enc ending', () => {
  const day = new Date(2026, 4, 9);
  expect(exportFileName(false, day)).toBe('pos-export_2026-05-09.zip');
  expect(exportFileName(true, day)).toBe('pos-export_2026-05-09.zip.enc');
});
