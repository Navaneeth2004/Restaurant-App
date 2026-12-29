import { summarizeStyleImport } from './useStyleTransfer';

test('an import says how many styles came, which were renamed and which were skipped', () => {
  expect(summarizeStyleImport({ success: true, added: 1, renamed: 0, skipped: [] })).toBe('1 bill style added');
  expect(summarizeStyleImport({ success: true, added: 2, renamed: 1, skipped: ['Bad: the design is not valid.'] }))
    .toBe('2 bill styles added (1 renamed because the name was taken), 1 skipped: Bad: the design is not valid.');
});
