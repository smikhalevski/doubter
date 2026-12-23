import { describe, expect, test } from 'vitest';
import * as d from '../../main/index.js';

describe('convert', () => {
  test('returns a shape', () => {
    expect(d.convert(() => 111)).toBeInstanceOf(d.ConvertShape);
  });

  test('converts an input value', () => {
    expect(d.convert(input => input + 111).parse(222)).toBe(333);
  });
});

describe('convertAsync', () => {
  test('converts an input value asynchronously', async () => {
    await expect(d.convertAsync(input => Promise.resolve(input + 111)).parseAsync(222)).resolves.toBe(333);
  });
});
