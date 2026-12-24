import { describe, expect, test } from 'vitest';
import { BigIntShape } from '../../main/index.js';
import {
  CODE_BIGINT_GT,
  CODE_BIGINT_GTE,
  CODE_BIGINT_LT,
  CODE_BIGINT_LTE,
  CODE_BIGINT_MULTIPLE_OF,
} from '../../main/constants.js';

describe('between', () => {
  test('raises if value is not in the range', () => {
    const shape = new BigIntShape().between(2, '5');

    expect(shape.try(1n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_GTE, input: 1n, param: 2n, message: 'Must be greater than or equal to 2n' }],
    });

    expect(shape.try(6n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_LTE, input: 6n, param: 5n, message: 'Must be less than or equal to 5n' }],
    });

    expect(shape.parse(2n)).toBe(2n);
    expect(shape.parse(5n)).toBe(5n);
  });

  test('overrides message', () => {
    expect(new BigIntShape().between(2, 5, { message: 'xxx', meta: 'yyy' }).try(6n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_LTE, input: 6n, param: 5n, message: 'xxx', meta: 'yyy' }],
    });
  });
});

describe('gt', () => {
  test('raises if value is not greater than', () => {
    expect(new BigIntShape().gt(2).try(2n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_GT, input: 2n, param: 2n, message: 'Must be greater than 2n' }],
    });

    expect(new BigIntShape().gt(2).parse(3n)).toBe(3n);
  });

  test('overrides message', () => {
    expect(new BigIntShape().gt(2, { message: 'xxx', meta: 'yyy' }).try(0n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_GT, input: 0n, param: 2n, message: 'xxx', meta: 'yyy' }],
    });
  });
});

describe('lt', () => {
  test('raises if value is not less than', () => {
    expect(new BigIntShape().lt(2).try(2n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_LT, input: 2n, param: 2n, message: 'Must be less than 2n' }],
    });

    expect(new BigIntShape().lt(2).parse(1n)).toBe(1n);
  });

  test('overrides message', () => {
    expect(new BigIntShape().lt(2, { message: 'xxx', meta: 'yyy' }).try(3n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_LT, input: 3n, param: 2n, message: 'xxx', meta: 'yyy' }],
    });
  });
});

describe('multipleOf', () => {
  test('raises if value is not a multiple of a divisor', () => {
    expect(new BigIntShape().multipleOf(5).try(7n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_MULTIPLE_OF, input: 7n, param: 5n, message: 'Must be a multiple of 5n' }],
    });

    expect(new BigIntShape().multipleOf(5).parse(-10n)).toBe(-10n);
    expect(new BigIntShape().multipleOf('5').parse(0n)).toBe(0n);
  });

  test('raises if a divisor is zero', () => {
    expect(new BigIntShape().multipleOf(0).try(7n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_MULTIPLE_OF, input: 7n, param: 0n, message: 'Must be a multiple of 0n' }],
    });
  });

  test('overrides message', () => {
    expect(new BigIntShape().multipleOf(5, { message: 'xxx', meta: 'yyy' }).try(7n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_MULTIPLE_OF, input: 7n, param: 5n, message: 'xxx', meta: 'yyy' }],
    });
  });
});

describe('gte/min', () => {
  test('raises if value is not greater than or equal', () => {
    expect(new BigIntShape().gte(2).try(1n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_GTE, input: 1n, param: 2n, message: 'Must be greater than or equal to 2n' }],
    });

    expect(new BigIntShape().min(2).try(1n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_GTE, input: 1n, param: 2n, message: 'Must be greater than or equal to 2n' }],
    });

    expect(new BigIntShape().gte(2).parse(2n)).toBe(2n);
  });

  test('overrides message', () => {
    expect(new BigIntShape().gte(2, { message: 'xxx', meta: 'yyy' }).try(0n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_GTE, input: 0n, param: 2n, message: 'xxx', meta: 'yyy' }],
    });
  });
});

describe('lte/max', () => {
  test('raises if value is not less than or equal', () => {
    expect(new BigIntShape().lte(2).try(3n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_LTE, input: 3n, param: 2n, message: 'Must be less than or equal to 2n' }],
    });

    expect(new BigIntShape().max(2).try(3n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_LTE, input: 3n, param: 2n, message: 'Must be less than or equal to 2n' }],
    });

    expect(new BigIntShape().lte(2).parse(2n)).toBe(2n);
  });

  test('overrides message', () => {
    expect(new BigIntShape().lte(2, { message: 'xxx', meta: 'yyy' }).try(3n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_LTE, input: 3n, param: 2n, message: 'xxx', meta: 'yyy' }],
    });
  });
});

describe('positive/nonNegative', () => {
  test('raises if value is not positive', () => {
    expect(new BigIntShape().positive().try(0n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_GT, input: 0n, param: 0n, message: 'Must be greater than 0n' }],
    });

    expect(new BigIntShape().nonNegative().try(-111n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_GTE, input: -111n, param: 0n, message: 'Must be greater than or equal to 0n' }],
    });

    expect(new BigIntShape().positive().try(222n).ok).toBe(true);
    expect(new BigIntShape().nonNegative().try(0n).ok).toBe(true);
  });
});

describe('negative/nonPositive', () => {
  test('raises if value is not negative', () => {
    expect(new BigIntShape().negative().try(0n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_LT, input: 0n, param: 0n, message: 'Must be less than 0n' }],
    });

    expect(new BigIntShape().nonPositive().try(111n)).toEqual({
      ok: false,
      issues: [{ code: CODE_BIGINT_LTE, input: 111n, param: 0n, message: 'Must be less than or equal to 0n' }],
    });

    expect(new BigIntShape().negative().try(-222n).ok).toBe(true);
    expect(new BigIntShape().nonPositive().try(0n).ok).toBe(true);
  });
});
