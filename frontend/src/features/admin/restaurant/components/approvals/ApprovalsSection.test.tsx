import { fireEvent, render, screen } from '@testing-library/react';
import ApprovalsSection from 'features/admin/restaurant/components/approvals/ApprovalsSection';
import type { SettingsFormState } from 'features/admin/restaurant/hooks/useSettingsForm';

const state = (over: Record<string, string> = {}) => {
  const set = jest.fn();
  const s = { form: { supervisor_discount_cap: '20', supervisor_comp: 'true', cancel_grace_seconds: '120', ...over }, set } as unknown as SettingsFormState;
  return { s, set };
};

describe('ApprovalsSection', () => {
  it('shows the current limits', () => {
    render(<ApprovalsSection s={state().s} />);
    expect(screen.getByLabelText(/Most a supervisor may discount/)).toHaveValue('20');
    expect(screen.getByLabelText(/may cancel alone/)).toHaveValue('120');
  });

  it('warns when every cancel would need approval', () => {
    render(<ApprovalsSection s={state({ cancel_grace_seconds: '0' }).s} />);
    expect(screen.getByText(/every cancel needs approval/)).toBeInTheDocument();
  });

  it('saves a new discount limit', () => {
    const { s, set } = state();
    render(<ApprovalsSection s={s} />);
    fireEvent.change(screen.getByLabelText(/Most a supervisor may discount/), { target: { value: '35' } });
    expect(set).toHaveBeenCalledWith('supervisor_discount_cap', '35');
  });
});
