import { render, screen } from '@testing-library/react';
import { newBlock } from 'lib/billing/bill-blocks';
import { sampleBillData } from 'features/billing/preview/sample-data';
import { qrPath } from 'lib/browser/qr';
import DetailBlockView from './DetailBlockViews';
import BillDocument from './BillDocument';
import { DEFAULT_BILL_SPEC } from 'lib/billing/bill-blocks';

jest.mock('lib/browser/qr', () => ({ qrPath: jest.fn(() => ({ size: 21, d: 'M0 0h1v1h-1z' })) }));
const qr = qrPath as jest.Mock;
beforeEach(() => { qr.mockReset(); qr.mockReturnValue({ size: 21, d: 'M0 0h1v1h-1z' }); });

test('the payment QR carries the bill total on a live bill', () => {
  render(<DetailBlockView block={newBlock('upi')} data={sampleBillData()} />);
  expect(screen.getByRole('img', { name: 'Payment QR code' })).toBeInTheDocument();
  expect(qr).toHaveBeenCalledWith(expect.stringMatching(/^upi:\/\/pay\?pa=yourname@bank&pn=Sample%20Restaurant&am=357&cu=INR$/));
  expect(screen.getByText('Scan to pay')).toBeInTheDocument();
});

test('on a reprint of a paid bill the QR has no amount', () => {
  render(<DetailBlockView block={newBlock('upi')} data={{ ...sampleBillData(), payAmount: null }} />);
  expect(qr).toHaveBeenCalledWith(expect.not.stringContaining('am='));
});

test('the review QR holds the review link', () => {
  render(<DetailBlockView block={newBlock('review')} data={sampleBillData()} />);
  expect(qr).toHaveBeenCalledWith('https://g.page/r/your-restaurant/review');
});

test('the offer shows its date, the business block only what is on, and the token the parcel number', () => {
  const d = sampleBillData();
  const { rerender } = render(<DetailBlockView block={newBlock('offer')} data={d} />);
  expect(screen.getByText('10% off on your next visit')).toBeInTheDocument();
  expect(screen.getByText(/Valid till/)).toBeInTheDocument();
  rerender(<DetailBlockView block={{ ...newBlock('business'), showLegalName: false, showFssai: false }} data={d} />);
  expect(screen.getByText('GSTIN: 22AAAAA0000A1Z5')).toBeInTheDocument();
  expect(screen.queryByText(/FSSAI/)).not.toBeInTheDocument();
  rerender(<DetailBlockView block={newBlock('token')} data={{ ...d, token: 'P4' }} />);
  expect(screen.getByText('P4')).toBeInTheDocument();
});

test('a bill leaves out blocks whose details were never entered', () => {
  const empty = { ...sampleBillData(), details: { upiId: '', upiName: '', reviewUrl: '', socials: [], offerText: '', offerUntil: '', gstin: '', legalName: '', fssai: '' } };
  const spec = { ...DEFAULT_BILL_SPEC, blocks: [...DEFAULT_BILL_SPEC.blocks, newBlock('upi'), newBlock('offer')] };
  render(<BillDocument spec={spec} data={empty} />);
  expect(screen.queryByRole('img', { name: 'Payment QR code' })).not.toBeInTheDocument();
  expect(screen.queryByText('Next visit offer')).not.toBeInTheDocument();
});
