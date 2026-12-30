import { gstinProblem } from './payment-edit';

test('GSTIN validation: empty and unchanged are fine, new values need 15 characters', () => {
  expect(gstinProblem('', '32ABCDE1234F1Z5')).toBeNull();
  expect(gstinProblem('32abcde1234f1z5', '32ABCDE1234F1Z5')).toBeNull();
  expect(gstinProblem('SHORT1', null)).toMatch(/15/);
  expect(gstinProblem('SHORT1', 'SHORT1')).toBeNull();
  expect(gstinProblem('32ABCDE1234F1Z5', null)).toBeNull();
});
