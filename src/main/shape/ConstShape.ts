import { coerceToConst, getConstCoercibleInputs } from '../coerce/const.js';
import { NEVER } from '../coerce/never.js';
import { CODE_TYPE_CONST, MESSAGE_TYPE_CONST } from '../constants.js';
import { isEqual } from '../internal/lang.js';
import { IssueOptions, Message, ParseOptions, Result } from '../types.js';
import { createIssue } from '../utils.js';
import { Shape } from './Shape.js';

const nullInputs: readonly unknown[] = Object.freeze([null]);
const undefinedInputs: readonly unknown[] = Object.freeze([undefined]);

/**
 * The shape of a constant value.
 *
 * @template TValue The expected constant value.
 * @group Shapes
 */
export class ConstShape<out TValue> extends Shape<TValue> {
  /**
   * `true` if this shape coerces input values to the required type during parsing, or `false` otherwise.
   */
  isCoercing = false;

  /**
   * The issue options or the issue message.
   */
  protected _options;

  /**
   * Creates a new {@link ConstShape} instance.
   *
   * @param value The expected value.
   * @param options The issue options or the issue message.
   * @template TValue The expected value.
   */
  constructor(
    /**
     * The expected constant value.
     */
    readonly value: TValue,
    options?: IssueOptions | Message
  ) {
    super();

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
    const { value } = this;

    if (this.isCoercing) {
      return getConstCoercibleInputs(value);
    }
    if (value === undefined) {
      return undefinedInputs;
    }
    if (value === null) {
      return nullInputs;
    }
    return [value];
  }

  protected _apply(input: unknown, options: ParseOptions, _nonce: number): Result<TValue> {
    let output = input;

    if (!isEqual(input, this.value) && (!this.isCoercing || (output = coerceToConst(this.value, input)) === NEVER)) {
      return [createIssue(CODE_TYPE_CONST, input, MESSAGE_TYPE_CONST, this.value, options, this._options)];
    }

    return this._applyOperations(input, output, options, null) as Result;
  }
}
