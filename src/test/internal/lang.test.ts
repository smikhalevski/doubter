import { describe, expect, test } from 'vitest';
import {
  getCanonicalValue,
  isEqual,
  isEqualOrSubclass,
  isIterableObject,
  isValidDate,
} from '../../main/internal/lang.js';

describe('isEqual', () => {
  test('checks equality', () => {
    expect(isEqual(NaN, NaN)).toBe(true);
    expect(isEqual(111, 111)).toBe(true);
    expect(isEqual(111, 222)).toBe(false);
    expect(isEqual({}, {})).toBe(false);
  });

  test('0 is equal -0', () => {
    expect(isEqual(0, -0)).toBe(true);
  });
});

describe('isIterableObject', () => {
  test('returns value type', () => {
    expect(isIterableObject(new Map())).toBe(true);
    expect(isIterableObject(new Set())).toBe(true);
    expect(isIterableObject([])).toBe(true);
    expect(isIterableObject({ [Symbol.iterator]: 111 })).toBe(true);
    expect(isIterableObject({ [Symbol.iterator]: () => null })).toBe(true);
    expect(isIterableObject({ length: null })).toBe(true);
    expect(isIterableObject({ length: 0 })).toBe(true);
    expect(isIterableObject({ length: 1, 0: undefined })).toBe(true);
    expect(isIterableObject({ length: '1', 0: 'aaa' })).toBe(true);
    expect(isIterableObject({ length: { valueOf: () => 1 }, 0: 'aaa' })).toBe(true);

    expect(isIterableObject({ length: undefined })).toBe(false);
    expect(isIterableObject({ length: 'aaa' })).toBe(false);
    expect(isIterableObject('')).toBe(false);
  });

  test('returns false if an object does not have an element at each index', () => {
    expect(isIterableObject({ length: 111 })).toBe(false);
    expect(isIterableObject({ length: 2, 0: 'aaa' })).toBe(false);
    expect(isIterableObject({ length: 2, 1: 'aaa' })).toBe(false);
    expect(isIterableObject({ length: 0.5 })).toBe(false);
    expect(isIterableObject({ length: -1 })).toBe(false);
    expect(isIterableObject({ length: 10n })).toBe(false);
    expect(isIterableObject({ length: Infinity })).toBe(false);
  });
});

describe('isEqualOrSubclass', () => {
  test('returns true if a descendant class', () => {
    expect(isEqualOrSubclass(Number, Number)).toBe(true);
    expect(isEqualOrSubclass(Number, Object)).toBe(true);
    expect(isEqualOrSubclass(Number, String)).toBe(false);
  });
});

describe('isValidDate', () => {
  test('returns true if date and time is not NaN', () => {
    expect(isValidDate(111)).toBe(false);
    expect(isValidDate(new Date(NaN))).toBe(false);
    expect(isValidDate(new Date(111))).toBe(true);
  });
});

describe('getCanonicalValue', () => {
  test('unwraps primitives', () => {
    expect(getCanonicalValue(new String('aaa'))).toBe('aaa');
    expect(getCanonicalValue(new Number(111))).toBe(111);
    expect(getCanonicalValue(new Boolean(true))).toBe(true);
    expect(getCanonicalValue(Object(BigInt(111)))).toBe(BigInt(111));
    expect(getCanonicalValue(Object(Symbol.for('aaa')))).toBe(Symbol.for('aaa'));
  });

  test('preserves objects as is', () => {
    const obj = { valueOf: () => 111 };

    expect(getCanonicalValue(obj)).toBe(obj);
  });
});
