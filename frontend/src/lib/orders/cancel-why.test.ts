import { cancelWhy } from 'lib/orders/cancel-why';

describe('cancelWhy', () => {
  it('explains each reason the server can give', () => {
    expect(cancelWhy('printed')).toMatch(/already printed/);
    expect(cancelWhy('served')).toMatch(/already served/);
    expect(cancelWhy('late')).toMatch(/a while ago/);
  });

  it('falls back to a general sentence for anything else', () => {
    expect(cancelWhy(undefined)).toMatch(/past the point/);
    expect(cancelWhy('nonsense')).toMatch(/past the point/);
  });
});
