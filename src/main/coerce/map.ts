import { getCanonicalValue, isArray, isIterableObject, isMapEntry } from '../internal/lang.ts';
import { Type } from '../Type.ts';
import { NEVER } from './never.ts';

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
  if (Type.of(input) === Type.OBJECT) {
    return Object.entries(input as object);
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
