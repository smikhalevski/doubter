import { Type } from '../Type.ts';
import { isEqual } from './lang.ts';

export function isType(value: unknown): value is Type {
  return value instanceof Type;
}

/**
 * Returns `true` if type or literal `a` is assignable to the type or literal `b`.
 */
export function isAssignable(a: unknown, b: unknown): boolean {
  return b === Type.UNKNOWN || isEqual(a, b) || Type.of(a) === b;
}

/**
 * Returns an array of unique types and literals that comprise a union.
 */
export function unionTypes(types: readonly unknown[]): readonly unknown[] {
  const uniqueTypes = new Set(types);

  // Types absorb their literals, and an unknown type absorbs everything
  const unionTypes = Array.from(uniqueTypes).filter(type =>
    uniqueTypes.has(Type.UNKNOWN) ? type === Type.UNKNOWN : isType(type) || !uniqueTypes.has(Type.of(type))
  );

  return unionTypes.length === types.length ? types : unionTypes;
}

/**
 * Takes an array of arrays of types that are treated as an intersection of unions, and applies the distribution rule
 * that produces a union.
 *
 * ```
 * (a | b) & (a | b | c) → a | b
 * ```
 */
export function distributeTypes(types: ReadonlyArray<ReadonlyArray<unknown>>): readonly unknown[] {
  return types.length === 0 ? [] : types.reduce(intersectTypes);
}

function intersectTypes(a: readonly unknown[], b: readonly unknown[]): unknown[] {
  const types = [];

  for (let i = 0; i < a.length; ++i) {
    for (let j = 0; j < b.length; ++j) {
      if (isAssignable(b[j], a[i])) {
        types.push(b[j]);
      } else if (isAssignable(a[i], b[j])) {
        types.push(a[i]);
      }
    }
  }

  return types;
}
