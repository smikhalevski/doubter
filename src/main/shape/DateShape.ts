import { coerceToDate, dateCoercibleInputs } from '../coerce/date.ts';
import { NEVER } from '../coerce/never.ts';
import { CODE_TYPE_DATE, MESSAGE_TYPE_DATE } from '../constants.ts';
import { dateInputs } from '../internal/inputs.ts';
import { isValidDate } from '../internal/lang.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { Shape } from './Shape.ts';

/**
 * The shape of the {@link Date} object.
 *
 * @group Shapes
 */
export class DateShape extends Shape<Date> {
  /**
   * `true` if this shape coerces input values to the required type during parsing, or `false` otherwise.
   */
  isCoercing = false;

  /**
   * The issue options or the issue message.
   */
  protected _issueOptions;

  /**
   * Creates a new {@link DateShape} instance.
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
    return this.isCoercing ? dateCoercibleInputs : dateInputs;
  }

  protected _apply(input: any, options: ParseOptions, _nonce: number): Result<Date> {
    let output = input;

    if (!isValidDate(input) && (!this.isCoercing || (output = coerceToDate(input)) === NEVER)) {
      return [createIssue(CODE_TYPE_DATE, input, MESSAGE_TYPE_DATE, undefined, options, this._issueOptions)];
    }

    return this._applyOperations(input, output, options, null) as Result;
  }
}
