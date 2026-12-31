import { isArray } from './lang.ts';

/**
 * Returns an array of unique values, or the same array if it has no duplicates.
 */
export function unique<T>(values: T[]): T[];

export function unique<T>(values: readonly T[]): readonly T[];

export function unique<T>(values: readonly T[]): readonly T[] {
  const valueSet = new Set(values);

  return valueSet.size === values.length ? values : Array.from(valueSet);
}

/**
 * Returns the array as is, or wraps the value into an array.
 */
export function toArray<T>(value: T | readonly T[]): readonly T[] {
  return isArray(value) ? value : [value as T];
}

/**
 * Converts the key to a number if it represents a valid array index, or returns -1 if the key isn't an index.
 */
export function toArrayIndex(key: any): number {
  if (typeof key === 'string' && key !== '' + (key = +key)) {
    // The string isn't a canonical representation of a number
    return -1;
  }

  return typeof key === 'number' && key >>> 0 === key ? key : -1;
}
