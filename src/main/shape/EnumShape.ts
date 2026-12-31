import { coerceToConst, getConstCoercibleInputs } from '../coerce/const.ts';
import { NEVER } from '../coerce/never.ts';
import { CODE_TYPE_ENUM, MESSAGE_TYPE_ENUM } from '../constants.ts';
import { unique } from '../internal/arrays.ts';
import { getCanonicalValue, isArray } from '../internal/lang.ts';
import { hasOwn } from '../internal/objects.ts';
import { Type } from '../Type.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { Shape } from './Shape.ts';

/**
 * The shape of a value enumeration.
 *
 * @template TValue The union of allowed enum values.
 * @group Shapes
 */
export class EnumShape<out TValue> extends Shape<TValue> {
  /**
   * The array of allowed values, a const key-value mapping, or a TypeScript enum object.
   */
  readonly source: readonly TValue[] | Record<string, TValue>;

  /**
   * `true` if this shape coerces input values to the required type during parsing, or `false` otherwise.
   */
  isCoercing = false;

  /**
   * The array of unique enum values.
   */
  readonly values: readonly TValue[];

  /**
   * Same as {@link EnumShape.values} but optimized for lookups.
   */
  protected readonly _valueSet: ReadonlySet<TValue>;

  /**
   * The issue options or the issue message.
   */
  protected _options;

  /**
   * Creates a new {@link EnumShape} instance.
   *
   * @param source The array of allowed values, a const key-value mapping, or an enum object.
   * @param options The issue options or the issue message.
   * @template TValue The union of allowed enum values.
   */
  constructor(source: readonly TValue[] | Record<string, TValue>, options?: IssueOptions | Message) {
    super();

    this.source = source;
    this.values = getEnumValues(source);

    this._valueSet = new Set(this.values);
    this._options = options;
  }

  /**
   * Enables an input value coercion.
   *
   * @returns The clone of the shape.
   */
  coerce(): this {
    const shape = this._clone();
    shape.isCoercing = true;
    return shape;
  }

  protected _getInputs(): readonly unknown[] {
    const inputs: unknown[] = this.values.slice(0);

    if (!this.isCoercing || inputs.length === 0) {
      return inputs;
    }

    if (!isArray(this.source)) {
      inputs.push(...Object.keys(this.source));
    }

    for (let i = 0; i < this.values.length; ++i) {
      inputs.push(...getConstCoercibleInputs(this.values[i]));
    }

    return unique(inputs.concat(Type.ARRAY));
  }

  protected _isLiteral(): boolean {
    return !this.isCoercing && this.operations.length === 0;
  }

  protected _apply(input: any, options: ParseOptions, _nonce: number): Result<TValue> {
    let output = input;

    if (
      !this._valueSet.has(input) &&
      (!this.isCoercing || (output = coerceToEnum(this.source, this.values, this._valueSet, input)) === NEVER)
    ) {
      return [createIssue(CODE_TYPE_ENUM, input, MESSAGE_TYPE_ENUM, this.values, options, this._options)];
    }

    return this._applyOperations(input, output, options, null) as Result;
  }
}

/**
 * Returns unique values of the enum. Keys of a native enum that map a numeric value to its name are excluded.
 *
 * @param source The array of values, a native enum, or a mapping object.
 */
export function getEnumValues(source: Record<string, any>): any[] {
  if (isArray(source)) {
    return unique(source);
  }

  const values = [];

  for (const key in source) {
    const value = source[key];

    // A native enum maps a numeric value back to its name: { AAA: 0, 0: 'AAA' }
    if (typeof value !== 'string' || typeof source[value] !== 'number' || String(source[value]) !== key) {
      values.push(value);
    }
  }

  return unique(values);
}

function coerceToEnum<TValue>(
  source: readonly TValue[] | Record<string, TValue>,
  values: readonly TValue[],
  valueSet: ReadonlySet<TValue>,
  input: any
): TValue {
  if (isArray(input) && input.length === 1) {
    input = input[0];

    if (valueSet.has(input)) {
      return input;
    }
    if (isArray(input)) {
      // Only one level of arrays is unwrapped
      return NEVER;
    }
  }

  if (!isArray(source) && typeof (input = getCanonicalValue(input)) === 'string' && hasOwn(source, input)) {
    const value = (source as Record<string, TValue>)[input];

    // Numeric enums also contain a mapping from a value to its key
    if (valueSet.has(value)) {
      return value;
    }
  }

  for (let i = 0; i < values.length; ++i) {
    if (coerceToConst(values[i], input) !== NEVER) {
      return values[i];
    }
  }

  return NEVER;
}
