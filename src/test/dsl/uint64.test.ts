import { expect, test } from 'vitest';
import * as d from '../../main/index.ts';

test('accepts values in the range', () => {
  const values = [0n, 18446744073709551615n];

  for (let i = 0; i < values.length; ++i) {
    expect(d.uint64().parse(values[i])).toBe(values[i]);
  }
});

test('raises an issue for other values', () => {
  const values = [-1n, 18446744073709551616n, 1, '1'];

  for (let i = 0; i < values.length; ++i) {
    expect(d.uint64().try(values[i]).ok).toBe(false);
  }
});

test('overrides message', () => {
  expect(d.uint64('xxx').try(-1n)).toMatchObject({ ok: false, issues: [{ message: 'xxx' }] });
  expect(d.uint64('xxx').try('aaa')).toMatchObject({ ok: false, issues: [{ message: 'xxx' }] });
});
