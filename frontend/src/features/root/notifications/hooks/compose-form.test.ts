import { composeProblem, EMPTY_COMPOSE, toggleValue, toInput } from './compose-form';

const form = (over: Partial<typeof EMPTY_COMPOSE> = {}) => ({ ...EMPTY_COMPOSE, title: ' News ', body: ' Faster bills ', ...over });

test('an update needs a title and a message', () => {
  expect(composeProblem(EMPTY_COMPOSE)).toMatch(/title/);
  expect(composeProblem(form({ body: ' ' }))).toMatch(/message/);
  expect(composeProblem(form())).toBeNull();
});

test('a poll needs 2 to 6 different options, blanks ignored; its details are optional', () => {
  const poll = (options: string[]) => form({ kind: 'poll', body: '', options });
  expect(composeProblem(poll(['A', '']))).toMatch(/2 to 6/);
  expect(composeProblem(poll(['A', 'A']))).toMatch(/different/);
  expect(composeProblem(poll(['1', '2', '3', '4', '5', '6', '7']))).toMatch(/2 to 6/);
  expect(composeProblem(poll(['A', 'B', '']))).toBeNull();
});

test('a chosen audience needs at least one pick', () => {
  expect(composeProblem(form({ audienceType: 'plans' }))).toMatch(/who/i);
  expect(composeProblem(form({ audienceType: 'restaurants', values: ['abc'] }))).toBeNull();
});

test('the request is trimmed, carries options only for polls and the right audience shape', () => {
  expect(toInput(form())).toEqual({ kind: 'update', title: 'News', body: 'Faster bills', popup: false, audience: { type: 'all' } });
  expect(toInput(form({ kind: 'poll', options: [' A ', '', 'B'], audienceType: 'plans', values: ['lite'], popup: true })))
    .toEqual({ kind: 'poll', title: 'News', body: 'Faster bills', popup: true, options: ['A', 'B'], audience: { type: 'plans', values: ['lite'] } });
});

test('toggleValue adds and removes without changing the input', () => {
  const start = ['a'];
  expect(toggleValue(start, 'b')).toEqual(['a', 'b']);
  expect(toggleValue(['a', 'b'], 'a')).toEqual(['b']);
  expect(start).toEqual(['a']);
});
