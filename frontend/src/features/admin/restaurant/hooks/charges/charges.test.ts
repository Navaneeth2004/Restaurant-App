import { blankCharge, chargesProblem, parseCharges, stringifyCharges } from './charges';

test('saved charges come back as rows and an unreadable setting gives none', () => {
  const rows = parseCharges('[{"key":"c1","label":"Service","type":"percent","value":5,"applies":"dine_in"},{"label":"Packing","type":"fixed","value":10}]');
  expect(rows).toEqual([
    { label: 'Service', type: 'percent', value: '5', applies: 'dine_in' },
    { label: 'Packing', type: 'fixed', value: '10', applies: 'all' },
  ]);
  expect(parseCharges('not json')).toEqual([]);
  expect(parseCharges(undefined)).toEqual([]);
  expect(parseCharges('{"a":1}')).toEqual([]);
});

test('rows are written back trimmed', () => {
  expect(JSON.parse(stringifyCharges([{ label: ' Packing ', type: 'fixed', value: '10', applies: 'parcel' }]))).toEqual([{ label: 'Packing', type: 'fixed', value: '10', applies: 'parcel' }]);
});

test('every charge needs a name and a sensible amount', () => {
  expect(chargesProblem([])).toBeNull();
  expect(chargesProblem([blankCharge()])).toMatch(/needs a name/);
  expect(chargesProblem([{ ...blankCharge(), label: 'Service' }])).toMatch(/amount of "Service"/);
  expect(chargesProblem([{ ...blankCharge(), label: 'Service', value: '101' }])).toMatch(/between 0 and 100/);
  expect(chargesProblem([{ label: 'Packing', type: 'fixed', value: '250', applies: 'all' }])).toBeNull();
  expect(chargesProblem(Array.from({ length: 7 }, () => ({ label: 'x', type: 'fixed' as const, value: '1', applies: 'all' as const })))).toMatch(/At most 6/);
});
