import { NEVER } from '../coerce/never.ts';
import { coerceToNumber, numberCoercibleInputs } from '../coerce/number.ts';
import { CODE_TYPE_NUMBER, MESSAGE_TYPE_NUMBER } from '../constants.ts';
import { numberInputs } from '../internal/inputs.ts';
import type { Any, IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import type { AllowShape, ReplaceShape } from './Shape.ts';
import { Shape } from './Shape.ts';

/**
 * The shape of a number value.
 *
 * @group Shapes
 */
export class NumberShape extends Shape<number> {
  /**
   * `true` if this shape coerces input values to the required type during parsing, or `false` otherwise.
   */
  isCoercing = false;

  /**
   * The issue options or the issue message.
   */
  protected _issueOptions;

  /**
   * Creates a new {@link NumberShape} instance.
   *
   * @param options The issue options or the issue message.
   */
  constructor(options?: IssueOptions | Message) {
    super();

    this._issueOptions = options;
  }

  /**
   * Allows `NaN` as an input and output value.
   */
  nan(): AllowShape<this, number>;

  /**
   * Replaces an input `NaN` value with a default output value.
   *
   * @param defaultValue The value that is used instead of `NaN` in the output.
   */
  nan<TDefaultValue extends Any>(defaultValue: TDefaultValue): ReplaceShape<this, number, TDefaultValue>;

  nan(defaultValue?: any) {
    return this.replace(NaN, arguments.length === 0 ? NaN : defaultValue);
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
    return this.isCoercing ? numberCoercibleInputs : numberInputs;
  }

  protected _apply(input: any, options: ParseOptions, _nonce: number): Result<number> {
    let output = input;

    if (
      (typeof output !== 'number' || output !== output) &&
      (!this.isCoercing || (output = coerceToNumber(input)) === NEVER)
    ) {
      return [createIssue(CODE_TYPE_NUMBER, input, MESSAGE_TYPE_NUMBER, undefined, options, this._issueOptions)];
    }

    return this._applyOperations(input, output, options, null) as Result;
  }
}
