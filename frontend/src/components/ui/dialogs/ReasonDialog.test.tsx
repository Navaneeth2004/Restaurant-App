import { fireEvent, render, screen } from '@testing-library/react';
import ReasonDialog from './ReasonDialog';

test('Continue stays off until a reason is typed, then hands the trimmed reason over', () => {
  const onSubmit = jest.fn();
  render(<ReasonDialog title="Why?" message="Say why." onSubmit={onSubmit} onCancel={jest.fn()} />);
  const go = screen.getByRole('button', { name: 'Continue' });
  expect(go).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: '  Typed twice  ' } });
  expect(go).toBeEnabled();
  fireEvent.click(go);
  expect(onSubmit).toHaveBeenCalledWith('Typed twice');
});
