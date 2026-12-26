import { expect, test } from 'vitest';
import * as d from '../../main/index.ts';

test('accepts values in the range', () => {
  const values = [-2147483648, 0, 2147483647];

  for (let i = 0; i < values.length; ++i) {
    expect(d.int32().parse(values[i])).toBe(values[i]);
  }
});

test('raises an issue for other values', () => {
  const values = [-2147483649, 2147483648, 0.5, NaN, Infinity, 1n, '1'];

  for (let i = 0; i < values.length; ++i) {
    expect(d.int32().try(values[i]).ok).toBe(false);
  }
});

test('overrides message', () => {
  expect(d.int32('xxx').try(2147483648)).toMatchObject({ ok: false, issues: [{ message: 'xxx' }] });
  expect(d.int32('xxx').try('aaa')).toMatchObject({ ok: false, issues: [{ message: 'xxx' }] });
});
