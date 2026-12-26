import { expect, test } from 'vitest';
import * as d from '../../main/index.ts';

test('accepts values in the range', () => {
  const values = [0, 4294967295];

  for (let i = 0; i < values.length; ++i) {
    expect(d.uint32().parse(values[i])).toBe(values[i]);
  }
});

test('raises an issue for other values', () => {
  const values = [-1, 4294967296, 0.5, NaN, Infinity, 1n, '1'];

  for (let i = 0; i < values.length; ++i) {
    expect(d.uint32().try(values[i]).ok).toBe(false);
  }
});

test('overrides message', () => {
  expect(d.uint32('xxx').try(-1)).toMatchObject({ ok: false, issues: [{ message: 'xxx' }] });
  expect(d.uint32('xxx').try('aaa')).toMatchObject({ ok: false, issues: [{ message: 'xxx' }] });
});
