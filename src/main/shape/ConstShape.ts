import { coerceToConst, getConstCoercibleInputs } from '../coerce/const.ts';
import { NEVER } from '../coerce/never.ts';
import { CODE_TYPE_CONST, MESSAGE_TYPE_CONST } from '../constants.ts';
import { isEqual, isObjectLike } from '../internal/lang.ts';
import { defineReadonlyProperty } from '../internal/objects.ts';
import { cacheMessage } from '../internal/shapes.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { Shape } from './Shape.ts';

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
   * The expected constant value.
   */
  readonly value: TValue;

  /**
   * `true` if this shape coerces input values to the required type during parsing, or `false` otherwise.
   */
  isCoercing = false;

  /**
   * The issue options or the issue message.
   */
  protected _issueOptions;

  /**
   * Creates a new {@link ConstShape} instance.
   *
   * @param value The expected value.
   * @param options The issue options or the issue message.
   * @template TValue The expected value.
   */
  constructor(value: TValue, options?: IssueOptions | Message) {
    super();

    this.value = value;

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

  /**
   * The default issue message.
   */
  private get _defaultMessage(): Message {
    return defineReadonlyProperty(this, '_defaultMessage', cacheMessage(MESSAGE_TYPE_CONST, isObjectLike(this.value)));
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

  protected _isLiteral(): boolean {
    return !this.isCoercing && this.operations.length === 0;
  }

  protected _apply(input: unknown, options: ParseOptions, _nonce: number): Result<TValue> {
    let output = input;

    if (!isEqual(input, this.value) && (!this.isCoercing || (output = coerceToConst(this.value, input)) === NEVER)) {
      return [createIssue(CODE_TYPE_CONST, input, this._defaultMessage, this.value, options, this._issueOptions)];
    }

    return this._applyOperations(input, output, options, null) as Result;
  }
}
