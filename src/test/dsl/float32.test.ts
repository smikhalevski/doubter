import { expect, test } from 'vitest';
import * as d from '../../main/index.ts';

test('accepts values in the range', () => {
  const values = [-3.4028234663852886e38, 0.1, 3.4028234663852886e38];

  for (let i = 0; i < values.length; ++i) {
    expect(d.float32().parse(values[i])).toBe(values[i]);
  }
});

test('raises an issue for other values', () => {
  const values = [-3.5e38, 3.5e38, NaN, Infinity, -Infinity, 1n, '1'];

  for (let i = 0; i < values.length; ++i) {
    expect(d.float32().try(values[i]).ok).toBe(false);
  }
});

test('overrides message', () => {
  expect(d.float32('xxx').try(3.5e38)).toMatchObject({ ok: false, issues: [{ message: 'xxx' }] });
  expect(d.float32('xxx').try('aaa')).toMatchObject({ ok: false, issues: [{ message: 'xxx' }] });
});
