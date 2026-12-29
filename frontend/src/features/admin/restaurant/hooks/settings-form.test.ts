import { clampField, fromSettings, logoProblem, toPatch, validateSettings } from './settings-form';
import { DEFAULT_SETTINGS } from 'state/settings/settings-context';

const ok = fromSettings(DEFAULT_SETTINGS);

test('defaults fill the GST fields', () => {
  expect(ok).toMatchObject({ state_name: 'Kerala', sac_code: '9963', b2b_enabled: 'false', gstin: '' });
  expect(validateSettings(ok)).toBeNull();
});
test('numeric fields are clamped by the keyboard path, non-numbers are ignored', () => {
  expect(clampField('1000000', 0, 100)).toBe('100');
  expect(clampField('-5', 0, 100)).toBe('0');
  expect(clampField('', 0, 100)).toBe('');
  expect(clampField('abc', 0, 100)).toBeNull();
});
test('tax is allowed up to 100 (backend range) but not beyond', () => {
  expect(validateSettings({ ...ok, tax_percent: '18' })).toBeNull();
  expect(validateSettings({ ...ok, tax_percent: '100' })).toBeNull();
  expect(validateSettings({ ...ok, tax_percent: '101' })).toMatch(/Tax/);
  expect(validateSettings({ ...ok, tax_percent: '' })).toMatch(/Tax/);
});
test('colour, GSTIN and overdue minutes are checked', () => {
  expect(validateSettings({ ...ok, brand_color: '#12' })).toMatch(/colour/);
  expect(validateSettings({ ...ok, gstin: '22AAAAA' })).toMatch(/GSTIN/);
  expect(validateSettings({ ...ok, gstin: '22AAAAA0000A1Z5' })).toBeNull();
  expect(validateSettings({ ...ok, kitchen_overdue_mins: '0' })).toMatch(/overdue/);
});
test('the patch never contains the admin lock config or the logo', () => {
  const p = toPatch({ ...ok, gstin: ' 22aaaaa0000a1z5 ' });
  expect(p.gstin).toBe('22AAAAA0000A1Z5');
  expect(Object.keys(p)).not.toContain('admin_lock_config');
  expect(Object.keys(p)).not.toContain('logo_url');
});
test('a logo the server would refuse is refused here first', () => {
  expect(logoProblem({ name: 'a.png', type: 'image/png', size: 100 })).toBeNull();
  expect(logoProblem({ name: 'a.svg', type: 'image/svg+xml', size: 100 })).toMatch(/JPG, PNG/);
  expect(logoProblem({ name: 'a.jfif', type: 'image/jpeg', size: 100 })).toMatch(/JPG, PNG/);
  expect(logoProblem({ name: 'a.png', type: 'image/png', size: 3 * 1024 * 1024 })).toMatch(/2 MB/);
});

test('bill details are checked like the server checks them', () => {
  expect(validateSettings({ ...ok, upi_id: 'cafe@okhdfc', review_url: 'https://g.page/r/x/review', fssai: '12345678901234', offer_days: '30' })).toBeNull();
  expect(validateSettings({ ...ok, upi_id: 'cafe' })).toMatch(/UPI/);
  expect(validateSettings({ ...ok, review_url: 'http://g.page/x' })).toMatch(/https/);
  expect(validateSettings({ ...ok, review_url: 'not a link' })).toMatch(/https/);
  expect(validateSettings({ ...ok, social_handles: 'a\nb\nc\nd\ne' })).toMatch(/at most 4/);
  expect(validateSettings({ ...ok, fssai: '123' })).toMatch(/14 digits/);
  expect(validateSettings({ ...ok, offer_days: '0' })).toMatch(/1 to 365/);
});
test('the patch tidies the social handles and trims the details', () => {
  const p = toPatch({ ...ok, social_handles: ' @cafe \n\n @cafe_wa ', upi_id: ' cafe@okhdfc ' });
  expect(p.social_handles).toBe('@cafe\n@cafe_wa');
  expect(p.upi_id).toBe('cafe@okhdfc');
});
test('the daily report time and address are checked, and a new restaurant starts with it off', () => {
  expect(ok).toMatchObject({ report_email_enabled: 'false', report_email_time: '23:00', report_email_to: '' });
  expect(validateSettings({ ...ok, report_email_time: '' })).toMatch(/time of day/);
  expect(validateSettings({ ...ok, report_email_to: 'nope' })).toMatch(/email/);
  expect(validateSettings({ ...ok, report_email_to: 'me@example.com' })).toBeNull();
});
