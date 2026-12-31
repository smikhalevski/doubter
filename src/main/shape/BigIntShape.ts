import { bigintCoercibleInputs, coerceToBigInt } from '../coerce/bigint.ts';
import { NEVER } from '../coerce/never.ts';
import { CODE_TYPE_BIGINT, MESSAGE_TYPE_BIGINT } from '../constants.ts';
import { bigintInputs } from '../internal/inputs.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { Shape } from './Shape.ts';

/**
 * The shape of a bigint value.
 *
 * @group Shapes
 */
export class BigIntShape extends Shape<bigint> {
  /**
   * `true` if this shape coerces input values to the required type during parsing, or `false` otherwise.
   */
  isCoercing = false;

  /**
   * The issue options or the issue message.
   */
  protected _issueOptions;

  /**
   * Creates a new {@link BigIntShape} instance.
   *
   * @param options The issue options or the issue message.
   */
  constructor(options?: IssueOptions | Message) {
    super();

    this._issueOptions = options;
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
    return this.isCoercing ? bigintCoercibleInputs : bigintInputs;
  }

  protected _apply(input: any, options: ParseOptions, _nonce: number): Result<bigint> {
    let output = input;

    if (typeof output !== 'bigint' && (!this.isCoercing || (output = coerceToBigInt(input)) === NEVER)) {
      return [createIssue(CODE_TYPE_BIGINT, input, MESSAGE_TYPE_BIGINT, undefined, options, this._issueOptions)];
    }

    return this._applyOperations(input, output, options, null) as Result;
  }
}
