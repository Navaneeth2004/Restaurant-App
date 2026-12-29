import { render, screen } from '@testing-library/react';
import { helperInstaller, helperStatus } from 'api/restaurant/print.api';
import { useFeatures } from 'state/features/useFeatures';
import PrintHelperCard from './PrintHelperCard';

jest.mock('api/restaurant/print.api', () => ({ helperStatus: jest.fn(), helperInstaller: jest.fn() }));
jest.mock('api/access/devices.api', () => ({ createPairingCode: jest.fn() }));
jest.mock('state/features/useFeatures');

const plan = (on: boolean): void => { jest.mocked(useFeatures).mockReturnValue({ isOn: () => on } as unknown as ReturnType<typeof useFeatures>); };

beforeEach(() => {
  jest.mocked(helperStatus).mockResolvedValue({ online: 0, bill: 0 });
  jest.mocked(helperInstaller).mockResolvedValue({ available: true, version: '1.1.0' });
});

test('with the print helper in the plan the admin can download it and get a code', async () => {
  plan(true);
  render(<PrintHelperCard />);
  const link = await screen.findByRole('link', { name: /Download the helper \(1\.1\.0\)/ });
  expect(link).toHaveAttribute('href', '/api/print-helper/download');
  expect(screen.getByRole('button', { name: 'Get a code for a helper' })).toBeInTheDocument();
});

test('without it in the plan there is nothing to download or join', () => {
  plan(false);
  render(<PrintHelperCard />);
  expect(screen.getByText(/not part of your plan/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Get a code for a helper' })).toBeNull();
  expect(screen.queryByRole('link')).toBeNull();
  expect(helperInstaller).not.toHaveBeenCalled();
});
