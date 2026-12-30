import { render, screen } from '@testing-library/react';
import ControlTable from 'features/reports/control/components/ControlTable';
import type { ControlRow } from 'types/office/reports';

const none = { count: 0, value: 0 };
const row = (o: Partial<ControlRow>): ControlRow => ({
  name: 'Asha', orders: 4, bills: 3, taken: 1200, cancels: none, discounts: none, complimentary: none,
  short_payments: none, edits: 0, deletes: 0, reprints: 0, late_entries: 0, approvals: 0, given_away: 0, given_away_pct: null, ...o,
});

describe('ControlTable', () => {
  it('shows a dash where a person did nothing', () => {
    render(<ControlTable rows={[row({})]} sym="₹" />);
    expect(screen.getByText('Asha')).toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThan(5);
  });

  it('shows counts, values and the share given away', () => {
    render(<ControlTable sym="₹" rows={[row({ name: 'Ravi', cancels: { count: 2, value: 300 }, given_away: 300, given_away_pct: 25 })]} />);
    expect(screen.getByText('Ravi')).toBeInTheDocument();
    expect(screen.getByText(/2 · .*300/)).toBeInTheDocument();
    expect(screen.getByText(/25%/)).toBeInTheDocument();
  });
});
