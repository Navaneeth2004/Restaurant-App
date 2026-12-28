import { DEFAULT_SETTINGS } from 'state/settings/settings-context';
import { newBlock } from 'lib/billing/bill-blocks';
import { billDetailsOf, hasNothingToShow } from './bill-details';
import { sampleBillData } from 'features/billing/preview/sample-data';

const NOW = '2026-01-10T10:00:00Z';

test('the settings become printable details: handles are split per line, blanks stay empty', () => {
  const d = billDetailsOf({ ...DEFAULT_SETTINGS, social_handles: ' @cafe \n\n+91 98765 43210', upi_id: 'cafe@okhdfc' }, NOW);
  expect(d.socials).toEqual(['@cafe', '+91 98765 43210']);
  expect(d.upiId).toBe('cafe@okhdfc');
  expect(d.reviewUrl).toBe('');
});

test('an offer is valid for the days entered after the bill date, and has no date without days', () => {
  expect(billDetailsOf({ ...DEFAULT_SETTINGS, offer_text: '10% off', offer_days: '30' }, NOW).offerUntil).toMatch(/09 Feb 2026/);
  expect(billDetailsOf({ ...DEFAULT_SETTINGS, offer_text: '10% off', offer_days: '' }, NOW).offerUntil).toBe('');
});

test('a block with nothing entered is left out; business shows only what is on', () => {
  const none = { ...sampleBillData(), details: billDetailsOf(DEFAULT_SETTINGS, NOW) };
  for (const type of ['upi', 'review', 'social', 'offer'] as const) expect(hasNothingToShow(newBlock(type), none)).toBe(true);
  expect(hasNothingToShow(newBlock('business'), none)).toBe(true);
  expect(hasNothingToShow(newBlock('token'), none)).toBe(true);
  expect(hasNothingToShow(newBlock('token'), { ...none, token: 'P5' })).toBe(false);
  expect(hasNothingToShow({ ...newBlock('business'), showGstin: false, showLegalName: false }, { ...none, details: { ...none.details, fssai: '12345678901234' } })).toBe(false);
});
