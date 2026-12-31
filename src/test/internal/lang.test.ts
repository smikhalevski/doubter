import { describe, expect, test } from 'vitest';
import {
  getCanonicalValue,
  isBlank,
  isEqual,
  isEqualOrSubclass,
  isIterableObject,
  isValidDate,
} from '../../main/internal/lang.ts';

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
    expect(isIterableObject({ length: 0 })).toBe(true);
    expect(isIterableObject({ length: 1, 0: undefined })).toBe(true);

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
    expect(isIterableObject({ length: Infinity })).toBe(false);
  });

  test('returns false if the length is not a number', () => {
    expect(isIterableObject({ length: null })).toBe(false);
    expect(isIterableObject({ length: '' })).toBe(false);
    expect(isIterableObject({ length: false })).toBe(false);
    expect(isIterableObject({ length: '1', 0: 'aaa' })).toBe(false);
    expect(isIterableObject({ length: { valueOf: () => 1 }, 0: 'aaa' })).toBe(false);
    expect(isIterableObject({ length: 0n })).toBe(false);
    expect(isIterableObject({ length: 1n, 0: 'aaa' })).toBe(false);
    expect(isIterableObject({ length: Object(0n) })).toBe(false);
    expect(isIterableObject({ length: Symbol() })).toBe(false);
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

  test('returns false if an object has the prototype of a date, but it is not a date', () => {
    expect(isValidDate(Object.create(Date.prototype))).toBe(false);
  });
});

describe('isBlank', () => {
  test('returns true if a string is empty', () => {
    expect(isBlank('')).toBe(true);
  });

  test('returns true if a string consists of whitespace characters', () => {
    expect(isBlank(' ')).toBe(true);
    expect(isBlank('   ')).toBe(true);
    expect(isBlank('\t\n\v\f\r')).toBe(true);
    expect(isBlank('\u00a0\u1680\u2000\u200a\u2028\u2029\u202f\u205f\u3000\ufeff')).toBe(true);
  });

  test('returns false if a string has a non-whitespace character', () => {
    expect(isBlank('0')).toBe(false);
    expect(isBlank(' 0')).toBe(false);
    expect(isBlank('0 ')).toBe(false);
    expect(isBlank(' \n0\t ')).toBe(false);
    expect(isBlank('~')).toBe(false);
    expect(isBlank('\u007f')).toBe(false);
    expect(isBlank('\u200b')).toBe(false);
    expect(isBlank(' \u00e9')).toBe(false);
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

  test('preserves objects that have the prototype of a wrapper object, but are not wrapper objects', () => {
    for (const ctor of [String, Number, Boolean, BigInt, Symbol]) {
      const obj = Object.create(ctor.prototype);

      expect(getCanonicalValue(obj)).toBe(obj);
    }
  });
});
