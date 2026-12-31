import { Type } from '../Type.ts';
import { unknownInputs } from './inputs.ts';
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
  const typeSet = new Set(types);

  if (typeSet.has(Type.UNKNOWN)) {
    // An unknown type absorbs everything
    return unknownInputs;
  }

  // Types absorb their literals
  const unionTypes = Array.from(typeSet).filter(type => isType(type) || !typeSet.has(Type.of(type)));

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

function intersectTypes(leftTypes: readonly unknown[], rightTypes: readonly unknown[]): unknown[] {
  const types = [];

  for (let i = 0; i < leftTypes.length; ++i) {
    for (let j = 0; j < rightTypes.length; ++j) {
      if (isAssignable(rightTypes[j], leftTypes[i])) {
        types.push(rightTypes[j]);
        continue;
      }

      if (isAssignable(leftTypes[i], rightTypes[j])) {
        types.push(leftTypes[i]);
      }
    }
  }

  return types;
}
