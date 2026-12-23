import { coerceToConst, getConstCoercibleInputs } from '../coerce/const.js';
import { NEVER } from '../coerce/never.js';
import { CODE_TYPE_ENUM, MESSAGE_TYPE_ENUM } from '../constants.js';
import { unique } from '../internal/arrays.js';
import { getCanonicalValue, isArray } from '../internal/lang.js';
import { hasOwn } from '../internal/objects.js';
import { Type } from '../Type.js';
import { IssueOptions, Message, ParseOptions, Result } from '../types.js';
import { createIssue } from '../utils.js';
import { Shape } from './Shape.js';

/**
 * The shape of a value enumeration.
 *
 * @template Value The union of allowed enum values.
 * @group Shapes
 */
export class EnumShape<Value> extends Shape<Value> {
  /**
   * `true` if this shape coerces input values to the required type during parsing, or `false` otherwise.
   */
  isCoercing = false;

  /**
   * The array of unique enum values.
   */
  readonly values: readonly Value[];

  /**
   * Same as {@link EnumShape.values} but optimized for lookups.
   */
  protected readonly _valueSet: ReadonlySet<Value>;

  /**
   * The type issue options or the type issue message.
   */
  protected _options;

  /**
   * Creates a new {@link EnumShape} instance.
   *
   * @param source The array of allowed values, a const key-value mapping, or an enum object.
   * @param options The issue options or the issue message.
   * @template Value The union of allowed enum values.
   */
  constructor(
    /**
     * The array of allowed values, a const key-value mapping, or a TypeScript enum object.
     */
    readonly source: readonly Value[] | Record<string, Value>,
    options?: IssueOptions | Message
  ) {
    super();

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

  protected _apply(input: any, options: ParseOptions, _nonce: number): Result<Value> {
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
 * Returns unique values of the enum. Source must contain key-value and value-key mapping to be considered a native
 * enum.
 */
export function getEnumValues(source: Record<string, any>): any[] {
  if (isArray(source)) {
    return unique(source);
  }

  const values = new Set<number>();

  for (const key in source) {
    const a = source[key];
    const b = source[a];

    // Several keys may have the same value, but the value is mapped only to the last of these keys
    const isEnumEntry =
      source[b] === a &&
      ((typeof a === 'string' && typeof b === 'number') || (typeof a === 'number' && typeof b === 'string'));

    if (!isEnumEntry) {
      return unique(Object.values(source));
    }
    if (typeof a === 'number') {
      values.add(a);
    }
  }
  return Array.from(values);
}

function coerceToEnum<Value>(
  source: readonly Value[] | Record<string, Value>,
  values: readonly Value[],
  valueSet: ReadonlySet<Value>,
  input: any
): Value {
  if (isArray(input) && input.length === 1 && valueSet.has((input = input[0]))) {
    return input;
  }
  if (!isArray(source) && typeof (input = getCanonicalValue(input)) === 'string' && hasOwn(source, input)) {
    const value = (source as Record<string, Value>)[input];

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
