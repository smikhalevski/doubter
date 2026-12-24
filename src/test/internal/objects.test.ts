import { describe, expect, test, vi } from 'vitest';
import {
  cloneRecord,
  hasOwn,
  pickKeys,
  restoreClone,
  restorePrototype,
  setProperty,
} from '../../main/internal/objects.js';

describe('setProperty', () => {
  test('sets object value', () => {
    const obj: any = {};

    setProperty(obj, 'aaa', 111);

    expect(obj.hasOwnProperty('aaa')).toBe(true);
    expect(obj.aaa).toBe(111);
  });

  test('sets __proto__ value', () => {
    const obj: any = {};

    setProperty(obj, '__proto__', 111);

    expect(obj.hasOwnProperty('__proto__')).toBe(true);
    expect(obj.__proto__).toBe(111);
  });
});

describe('hasOwn', () => {
  test('returns true for own properties only', () => {
    expect(hasOwn({ aaa: 111 }, 'aaa')).toBe(true);
    expect(hasOwn({ aaa: 111 }, 'toString')).toBe(false);
    expect(hasOwn({ hasOwnProperty: 111 }, 'aaa')).toBe(false);
  });

  test('uses the fallback if Object.hasOwn is not supported', async () => {
    const nativeHasOwn = Object.hasOwn;

    vi.resetModules();
    Object.hasOwn = undefined!;

    const { hasOwn } = await import('../../main/internal/objects.js').finally(() => {
      Object.hasOwn = nativeHasOwn;
    });

    expect(hasOwn).not.toBe(nativeHasOwn);
    expect(hasOwn({ aaa: 111 }, 'aaa')).toBe(true);
    expect(hasOwn({ aaa: 111 }, 'toString')).toBe(false);
    expect(hasOwn({ hasOwnProperty: 111 }, 'aaa')).toBe(false);
  });
});

describe('cloneRecord', () => {
  test('clones limited number of keys', () => {
    const dict = { aaa: 111, bbb: 222 };
    const obj = cloneRecord(dict, 1);

    expect(dict).not.toBe(obj);
    expect(obj).toEqual({ aaa: 111 });
  });

  test('does not copy keys', () => {
    const dict = { aaa: 111, bbb: 222 };
    const obj = cloneRecord(dict, 0);

    expect(dict).not.toBe(obj);
    expect(obj).toEqual({});
  });

  test('returns a plain object', () => {
    class TestClass {
      aaa = 111;
    }

    const obj = cloneRecord(new TestClass(), 1);

    expect(Object.getPrototypeOf(obj)).toBe(Object.prototype);
    expect(obj).toStrictEqual({ aaa: 111 });
  });
});

describe('restorePrototype', () => {
  test('returns the object if the source is a plain object', () => {
    const obj = { aaa: 111 };

    expect(restorePrototype({ aaa: 111 }, obj)).toBe(obj);
    expect(Object.getPrototypeOf(obj)).toBe(Object.prototype);
  });

  test('sets the null prototype', () => {
    const source = Object.assign(Object.create(null), { aaa: 111 });
    const obj = { aaa: 111 };

    expect(restorePrototype(source, obj)).toBe(obj);
    expect(Object.getPrototypeOf(obj)).toBeNull();
  });

  test('sets the prototype without calling its accessors', () => {
    class TestClass {
      get aaa() {
        return 111;
      }
    }

    const obj = { aaa: 222 };

    expect(restorePrototype(new TestClass(), obj)).toBe(obj);
    expect(obj).toBeInstanceOf(TestClass);
    expect(Object.entries(obj)).toEqual([['aaa', 222]]);
  });
});

describe('restoreClone', () => {
  test('returns the clone if the source is a plain object', () => {
    const source = { aaa: 111 };
    const clone = { ...source };

    expect(restoreClone(source, clone)).toBe(clone);
    expect(Object.getPrototypeOf(clone)).toBe(Object.prototype);
  });

  test('sets the prototype and adds inherited keys', () => {
    class TestClass {
      aaa = 111;
    }

    const source = Object.assign(Object.create(new TestClass()), { bbb: 222 });
    const clone = { ...source };

    expect(restoreClone(source, clone)).toBe(clone);
    expect(Object.getPrototypeOf(clone)).toBe(Object.getPrototypeOf(source));
    expect(Object.entries(clone)).toEqual([
      ['bbb', 222],
      ['aaa', 111],
    ]);
  });

  test('does not replace a property of the clone with an inherited property', () => {
    const source = Object.create({ aaa: 111 });
    const clone = { aaa: 222 };

    restoreClone(source, clone);

    expect(Object.entries(clone)).toEqual([['aaa', 222]]);
  });

  test('does not call a setter of the prototype', () => {
    const setterMock = vi.fn();

    const source = Object.create(
      Object.defineProperty({}, 'aaa', { get: () => 111, set: setterMock, enumerable: true })
    );
    const clone = { ...source };

    restoreClone(source, clone);

    expect(Object.getOwnPropertyDescriptor(clone, 'aaa')).toEqual({
      value: 111,
      writable: true,
      enumerable: true,
      configurable: true,
    });

    expect(setterMock).not.toHaveBeenCalled();
  });

  test('safely adds inherited __proto__', () => {
    const source = Object.create(JSON.parse('{"__proto__":{"aaa":111}}'));
    const clone = { ...source };

    restoreClone(source, clone);

    expect(Object.getPrototypeOf(clone)).toBe(Object.getPrototypeOf(source));
    expect(Object.getOwnPropertyNames(clone)).toEqual(['__proto__']);
  });

  test('sets the null prototype', () => {
    const source = Object.assign(Object.create(null), { aaa: 111 });
    const clone = { ...source };

    expect(restoreClone(source, clone)).toBe(clone);
    expect(Object.getPrototypeOf(clone)).toBeNull();
    expect(Object.entries(clone)).toEqual([['aaa', 111]]);
  });
});

describe('pickKeys', () => {
  test('picks a limited number of present keys in the given order', () => {
    const source = { aaa: 111, bbb: undefined, ccc: 333 };

    expect(Object.entries(pickKeys(source, ['ccc', 'ddd', 'bbb', 'aaa'], 3))).toEqual([
      ['ccc', 333],
      ['bbb', undefined],
    ]);
    expect(pickKeys(source, ['aaa'], 0)).toEqual({});
  });

  test('does not set the prototype if __proto__ is picked', () => {
    const obj = pickKeys(JSON.parse('{"__proto__":{"aaa":111}}'), ['__proto__'], 1);

    expect(Object.getPrototypeOf(obj)).toBe(Object.prototype);
    expect(Object.entries(obj)).toEqual([['__proto__', { aaa: 111 }]]);
  });
});
