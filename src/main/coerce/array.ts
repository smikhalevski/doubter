import { getCanonicalValue, isArray, isIterableObject } from '../internal/lang.js';

/**
 * Coerces a value to an array.
 *
 * @param input The value to coerce.
 * @returns An array.
 */
export function coerceToArray(input: unknown): unknown[] {
  if (isIterableObject(getCanonicalValue(input))) {
    return Array.from(input as Iterable<unknown>);
  }

  return [input];
}

/**
 * Coerces a value to a new {@link Set}.
 *
 * @param input The value to coerce.
 * @returns A set of unique values.
 */
export function coerceToSet(input: unknown): Set<unknown> {
  return new Set(isArray(input) ? input : coerceToArray(input));
}
