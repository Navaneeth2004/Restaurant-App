import { sheetTemplate } from 'features/admin/menu/sheet/sheet-template';

test('the template starts with the headings the importer needs, and opens in Excel with the right characters', () => {
  const text = sheetTemplate();
  expect(text.startsWith('\uFEFFCategory,Name,Price,')).toBe(true);
  expect(text.split('\r\n').filter(Boolean)).toHaveLength(4);
});

test('it shows how portions and weight are written', () => {
  const text = sheetTemplate();
  expect(text).toContain('Half=120; Full=200');
  expect(text).toContain(',weight,kg,');
});
