import { NEVER } from '../coerce/never.ts';
import { coerceToString, stringCoercibleInputs } from '../coerce/string.ts';
import { CODE_TYPE_STRING, MESSAGE_TYPE_STRING } from '../constants.ts';
import { stringInputs } from '../internal/inputs.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { Shape } from './Shape.ts';

/**
 * The shape of a string value.
 *
 * @group Shapes
 */
export class StringShape extends Shape<string> {
  /**
   * `true` if this shape coerces input values to the required type during parsing, or `false` otherwise.
   */
  isCoercing = false;

  /**
   * The issue options or the issue message.
   */
  protected _issueOptions;

  /**
   * Creates a new {@link StringShape} instance.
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
    return this.isCoercing ? stringCoercibleInputs : stringInputs;
  }

  protected _apply(input: any, options: ParseOptions, _nonce: number): Result<string> {
    let output = input;

    if (typeof output !== 'string' && (!this.isCoercing || (output = coerceToString(input)) === NEVER)) {
      return [createIssue(CODE_TYPE_STRING, input, MESSAGE_TYPE_STRING, undefined, options, this._issueOptions)];
    }

    return this._applyOperations(input, output, options, null) as Result;
  }
}
