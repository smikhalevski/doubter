/**
 * Returns an array of unique values, or the same array if it has no duplicates.
 */
export function unique<T>(values: T[]): T[];

export function unique<T>(values: readonly T[]): readonly T[];

export function unique<T>(values: readonly T[]): readonly T[] {
  const uniqueValues = new Set(values);

  return uniqueValues.size === values.length ? values : Array.from(uniqueValues);
}

/**
 * Converts `k` to a number if it represents a valid array index, or returns -1 if `k` isn't an index.
 */
export function toArrayIndex(k: any): number {
  return (typeof k === 'number' || (typeof k === 'string' && k === '' + (k = +k))) && k >>> 0 === k ? k : -1;
}
