import { getCanonicalValue, isArray, isBlank } from '../internal/lang.js';
import { Type } from '../Type.js';
import { NEVER } from './never.js';

/**
 * The array of inputs that are coercible to a number with {@link coerceToNumber}.
 */
export const numberCoercibleInputs: readonly unknown[] = Object.freeze([
  Type.ARRAY,
  Type.OBJECT,
  Type.NUMBER,
  Type.STRING,
  Type.BOOLEAN,
  Type.BIGINT,
  Type.DATE,
  null,
  undefined,
]);

/**
 * Coerces a value to a number (not `NaN`).
 *
 * @param input The value to coerce.
 * @returns A number value, or {@link NEVER} if coercion isn't possible.
 */
export function coerceToNumber(input: unknown): number {
  if (typeof input === 'string') {
    // The most common input is checked first
    const output = +input;

    if (output !== 0) {
      return output === output ? output : NEVER;
    }

    // A blank string is converted to 0, but it isn't a number. This is checked only if the output is 0,
    // a check before the conversion slows down every string
    return isBlank(input) ? NEVER : output;
  }

  if (isArray(input) && input.length === 1 && typeof (input = input[0]) === 'number') {
    return input === input ? input : NEVER;
  }

  if (input === null || input === undefined) {
    return 0;
  }

  input = getCanonicalValue(input);

  if (typeof input === 'string' && isBlank(input)) {
    return NEVER;
  }

  if (
    (typeof input === 'string' || typeof input === 'boolean' || typeof input === 'number' || input instanceof Date) &&
    (input = +input) === input
  ) {
    return input as number;
  }

  if (typeof input === 'bigint' && input >= Number.MIN_SAFE_INTEGER && input <= Number.MAX_SAFE_INTEGER) {
    return Number(input);
  }

  return NEVER;
}
