import { expect, test } from 'vitest';
import * as d from '../../main/index.js';

test('accepts values in the range', () => {
  const values = [-9223372036854775808n, 0n, 9223372036854775807n];

  for (let i = 0; i < values.length; ++i) {
    expect(d.int64().parse(values[i])).toBe(values[i]);
  }
});

test('raises an issue for other values', () => {
  const values = [-9223372036854775809n, 9223372036854775808n, 1, '1'];

  for (let i = 0; i < values.length; ++i) {
    expect(d.int64().try(values[i]).ok).toBe(false);
  }
});

test('overrides message', () => {
  expect(d.int64('xxx').try(9223372036854775808n)).toMatchObject({ ok: false, issues: [{ message: 'xxx' }] });
  expect(d.int64('xxx').try('aaa')).toMatchObject({ ok: false, issues: [{ message: 'xxx' }] });
});
