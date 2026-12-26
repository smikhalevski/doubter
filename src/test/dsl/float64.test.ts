import { expect, test } from 'vitest';
import * as d from '../../main/index.ts';

test('accepts values in the range', () => {
  const values = [-Number.MAX_VALUE, 0.1, Number.MAX_VALUE];

  for (let i = 0; i < values.length; ++i) {
    expect(d.float64().parse(values[i])).toBe(values[i]);
  }
});

test('raises an issue for other values', () => {
  const values = [NaN, Infinity, -Infinity, 1n, '1'];

  for (let i = 0; i < values.length; ++i) {
    expect(d.float64().try(values[i]).ok).toBe(false);
  }
});

test('overrides message', () => {
  expect(d.float64('xxx').try(Infinity)).toMatchObject({ ok: false, issues: [{ message: 'xxx' }] });
  expect(d.float64('xxx').try('aaa')).toMatchObject({ ok: false, issues: [{ message: 'xxx' }] });
});
