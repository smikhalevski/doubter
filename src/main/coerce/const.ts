import { getCanonicalValue, isArray, isEqual } from '../internal/lang.ts';
import { Type } from '../Type.ts';
import { bigintCoercibleInputs, coerceToBigInt } from './bigint.ts';
import { booleanCoercibleInputs, coerceToBoolean } from './boolean.ts';
import { coerceToDate, dateCoercibleInputs } from './date.ts';
import { NEVER } from './never.ts';
import { coerceToNumber, numberCoercibleInputs } from './number.ts';
import { coerceToString, stringCoercibleInputs } from './string.ts';

/**
 * The array of inputs that are coercible to `NaN` with {@link coerceToConst}.
 */
const nanCoercibleInputs: readonly unknown[] = Object.freeze([
  Type.ARRAY,
  Type.OBJECT, // new Number(NaN)
  NaN,
]);

/**
 * Returns the array of types that are coercible to a constant value with {@link coerceToConst}.
 */
export function getConstCoercibleInputs(value: unknown): readonly unknown[] {
  const canonicalValue = getCanonicalValue(value);

  if (typeof canonicalValue === 'bigint') {
    return bigintCoercibleInputs;
  }
  if (typeof canonicalValue === 'number') {
    return canonicalValue !== canonicalValue ? nanCoercibleInputs : numberCoercibleInputs;
  }
  if (typeof canonicalValue === 'string') {
    return stringCoercibleInputs;
  }
  if (typeof canonicalValue === 'boolean') {
    return booleanCoercibleInputs;
  }
  if (value instanceof Date) {
    return dateCoercibleInputs;
  }
  return [Type.ARRAY, value];
}

/**
 * Coerces an input value to the given constant value.
 *
 * @param value The literal value to which an `input` must be coerced.
 * @param input The input to coerce.
 * @returns `value` if `input` is coercible to `value` or {@link NEVER} if coercion isn't possible.
 */
export function coerceToConst<T>(value: T, input: unknown): T {
  if (isArray(input) && input.length === 1) {
    input = input[0];

    if (isEqual(input, value)) {
      return value;
    }
    if (isArray(input)) {
      // Only one level of arrays is unwrapped
      return NEVER;
    }
  }

  const canonicalValue = getCanonicalValue(value);

  if (canonicalValue instanceof Date) {
    const date = coerceToDate(input);

    return date !== NEVER && date.getTime() === canonicalValue.getTime() ? value : NEVER;
  }

  return isEqual(coerceToTypeOf(canonicalValue, input), canonicalValue) ? value : NEVER;
}

/**
 * Coerces an input value to the type of the given primitive value.
 *
 * @param value The primitive value.
 * @param input The input to coerce.
 * @returns The coerced input, or {@link NEVER} if coercion isn't possible. An input is returned as is if there's no
 * coercion to the type.
 */
export function coerceToTypeOf(value: unknown, input: unknown): unknown {
  switch (typeof value) {
    case 'bigint':
      return coerceToBigInt(input);

    case 'number':
      input = getCanonicalValue(input);

      return input !== input ? input : coerceToNumber(input);

    case 'string':
      return coerceToString(input);

    case 'boolean':
      return coerceToBoolean(input);

    default:
      return input;
  }
}
