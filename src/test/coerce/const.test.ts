import { describe, expect, test } from 'vitest';
import { coerceToConst } from '../../main/coerce/const.ts';
import { NEVER } from '../../main/index.ts';

describe('coerceToConst', () => {
  test('coerces to a bigint', () => {
    expect(coerceToConst(BigInt(111), '111')).toBe(BigInt(111));
    expect(coerceToConst(BigInt(111), ['111'])).toBe(BigInt(111));
  });

  test('coerces to a number', () => {
    expect(coerceToConst(111, '111')).toBe(111);
    expect(coerceToConst(111, ['111'])).toBe(111);
    expect(coerceToConst(111, new Number(111))).toBe(111);
    expect(coerceToConst(NaN, new Number(NaN))).toBe(NaN);
    expect(coerceToConst(NaN, NaN)).toBe(NaN);
  });

  test('does not coerce a blank string to a number or a bigint', () => {
    expect(coerceToConst(0, '0')).toBe(0);
    expect(coerceToConst(0, '')).toBe(NEVER);
    expect(coerceToConst(0, ' ')).toBe(NEVER);
    expect(coerceToConst(0, [''])).toBe(NEVER);

    expect(coerceToConst(BigInt(0), '0')).toBe(BigInt(0));
    expect(coerceToConst(BigInt(0), '')).toBe(NEVER);
    expect(coerceToConst(BigInt(0), ' ')).toBe(NEVER);
    expect(coerceToConst(BigInt(0), [''])).toBe(NEVER);
  });

  test('coerces to a string', () => {
    expect(coerceToConst('111', 111)).toBe('111');
    expect(coerceToConst('111', [111])).toBe('111');
  });

  test('coerces to a boolean', () => {
    expect(coerceToConst(true, 'true')).toBe(true);
    expect(coerceToConst(true, ['true'])).toBe(true);
    expect(coerceToConst(true, 1)).toBe(true);
  });

  test('coerces to a Date', () => {
    const value = new Date(1698059765298);

    expect(coerceToConst(value, value)).toBe(value);
    expect(coerceToConst(value, 1698059765298)).toBe(value);
    expect(coerceToConst(value, '2023-10-23T11:16:05.298Z')).toBe(value);
    expect(coerceToConst(value, [value])).toBe(value);
    expect(coerceToConst(value, [1698059765298])).toBe(value);
    expect(coerceToConst(value, ['2023-10-23T11:16:05.298Z'])).toBe(value);
    expect(coerceToConst(value, new Date())).toBe(NEVER);
  });

  test('unwraps only an outer array', () => {
    const value = ['aaa'];

    expect(coerceToConst(value, [value])).toBe(value);
    expect(coerceToConst(value, [[value]])).toBe(NEVER);
    expect(coerceToConst(111, [[111]])).toBe(NEVER);
    expect(coerceToConst('aaa', [['aaa']])).toBe(NEVER);
  });
});
