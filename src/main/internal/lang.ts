export const isArray = Array.isArray;

export function identity<T>(value: T): T {
  return value;
}

/**
 * [SameValueZero](https://tc39.es/ecma262/multipage/abstract-operations.html#sec-samevaluezero) comparison.
 */
export function isEqual(a: unknown, b: unknown): boolean {
  return a === b || (a !== a && b !== b);
}

export function isObjectLike<T extends Record<any, any>>(value: unknown): value is T {
  return value !== null && typeof value === 'object';
}

export function isObject(value: unknown): boolean {
  return isObjectLike(value) && !isArray(value);
}

export function isPlainObject(value: unknown): value is object {
  return isObjectLike(value) && ((value = Object.getPrototypeOf(value)) === null || value === Object.prototype);
}

export function isIterableObject(value: any): value is Iterable<any> {
  return isObjectLike(value) && (Symbol.iterator in value || isDenseArrayLike(value));
}

/**
 * Returns `true` if an object has a `length` that is a number, and an element at each index up to it.
 *
 * Elements are required, because an array created from an untrusted `{ length: 1e9 }` would exhaust the memory.
 */
function isDenseArrayLike(value: any): boolean {
  const { length } = value;

  if (typeof length !== 'number') {
    return false;
  }

  for (let i = 0; i < length; ++i) {
    if (!(i in value)) {
      return false;
    }
  }

  return length >= 0;
}

export function isEqualOrSubclass(ctor: Function, superCtor: Function): boolean {
  return ctor === superCtor || superCtor.prototype.isPrototypeOf(ctor.prototype);
}

export function isValidDate(value: unknown): value is Date {
  try {
    return value instanceof Date && (value = value.getTime()) === value;
  } catch {
    // The value has the prototype of a date, but it isn't a date
    return false;
  }
}

export function isMapEntry(value: unknown): value is [unknown, unknown] {
  return isArray(value) && value.length === 2;
}

/**
 * Returns `true` if a string is empty or consists of whitespace characters only.
 *
 * @param value The string to check.
 */
export function isBlank(value: string): boolean {
  return value.length === 0 || value.trim().length === 0;
}

/**
 * Returns the primitive value of
 * [a wrapper object](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Data_structures#primitive_values), or
 * returns the value as is.
 *
 * @param value The value to unwrap.
 */
export function getCanonicalValue(value: unknown): unknown {
  if (
    isObjectLike(value) &&
    (value instanceof String ||
      value instanceof Number ||
      value instanceof Boolean ||
      value instanceof BigInt ||
      value instanceof Symbol)
  ) {
    try {
      return value.valueOf();
    } catch {
      // The value has the prototype of a wrapper object, but it isn't a wrapper object
    }
  }

  return value;
}
