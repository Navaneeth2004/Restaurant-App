import { render, screen } from '@testing-library/react';
import { serverBackups } from 'api/platform/root.api';
import BackupCard from './BackupCard';

jest.mock('api/platform/root.api', () => ({ serverBackups: jest.fn(), runServerBackup: jest.fn() }));

const base = { at: new Date().toISOString(), size_mb: 3, age_hours: 1, stale: false, count: 2, keep: 14, dir: 'D:/pos-backups', auto: true };

test('with no second place it says so', async () => {
  (serverBackups as jest.Mock).mockResolvedValue({ ...base, copy: null });
  render(<BackupCard />);
  expect(await screen.findByText(/there is no second place/)).toBeInTheDocument();
});

test('a working second place is shown', async () => {
  (serverBackups as jest.Mock).mockResolvedValue({ ...base, copy: { dir: 'E:/usb', at: base.at, error: null } });
  render(<BackupCard />);
  expect(await screen.findByText(/Second copy with the photos: E:\/usb/)).toBeInTheDocument();
  expect(screen.getByText('ok')).toBeInTheDocument();
});

test('a failed second copy needs attention', async () => {
  (serverBackups as jest.Mock).mockResolvedValue({ ...base, copy: { dir: 'E:/usb', at: null, error: 'drive missing' } });
  render(<BackupCard />);
  expect(await screen.findByText(/second copy in E:\/usb failed: drive missing/)).toBeInTheDocument();
  expect(screen.getByText('needs attention')).toBeInTheDocument();
});
