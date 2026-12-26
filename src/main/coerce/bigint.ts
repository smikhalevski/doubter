import { getCanonicalValue, isArray, isBlank } from '../internal/lang.ts';
import { Type } from '../Type.ts';
import { NEVER } from './never.ts';

/**
 * The array of inputs that are coercible to a bigint with {@link coerceToBigInt}.
 */
export const bigintCoercibleInputs: readonly unknown[] = Object.freeze([
  Type.ARRAY,
  Type.BIGINT,
  Type.OBJECT,
  Type.STRING,
  Type.NUMBER,
  Type.BOOLEAN,
  null,
  undefined,
]);

/**
 * Coerces a value to a bigint.
 *
 * @param input The value to coerce.
 * @returns A bigint value, or {@link NEVER} if coercion isn't possible.
 */
export function coerceToBigInt(input: unknown): bigint {
  if (isArray(input) && input.length === 1 && typeof (input = input[0]) === 'bigint') {
    return input;
  }

  if (input === null || input === undefined) {
    return 0n;
  }

  input = getCanonicalValue(input);

  if (typeof input === 'string') {
    try {
      const output = BigInt(input);

      // A blank string is converted to 0n, but it isn't a bigint
      if (output !== 0n || !isBlank(input)) {
        return output;
      }
    } catch {}

    return NEVER;
  }

  if (typeof input === 'bigint' || typeof input === 'number' || typeof input === 'boolean') {
    try {
      return BigInt(input);
    } catch {}
  }

  return NEVER;
}
