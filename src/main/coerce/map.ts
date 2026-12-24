import { getCanonicalValue, isArray, isIterableObject, isMapEntry, isObjectLike } from '../internal/lang.js';
import { NEVER } from './never.js';

/**
 * Coerces a value to an array of Map entries.
 *
 * @param input A value to coerce.
 * @returns An array of entries, or {@link NEVER} if coercion isn't possible.
 */
export function coerceToMapEntries(input: unknown): [unknown, unknown][] {
  if (isArray(input)) {
    return areMapEntries(input) ? input : NEVER;
  }

  input = getCanonicalValue(input);

  if (isIterableObject(input)) {
    return areMapEntries((input = Array.from(input))) ? input : NEVER;
  }
  if (isObjectLike(input)) {
    return Object.entries(input);
  }

  return NEVER;
}

function areMapEntries(values: unknown[]): values is [unknown, unknown][] {
  // Each index is read, since a hole isn't an entry, and Array.prototype.every skips holes
  for (let i = 0; i < values.length; ++i) {
    if (!isMapEntry(values[i])) {
      return false;
    }
  }

  return true;
}
