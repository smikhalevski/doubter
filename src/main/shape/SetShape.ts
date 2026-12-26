import { coerceToSet } from '../coerce/array.js';
import { CODE_TYPE_SET, MESSAGE_TYPE_SET } from '../constants.js';
import { toArrayIndex } from '../internal/arrays.js';
import { setInputs } from '../internal/inputs.js';
import { isArray } from '../internal/lang.js';
import { concatIssues, reduceMaxIssues, toDeepPartialShape, unshiftIssuesPath } from '../internal/shapes.js';
import { Type } from '../Type.js';
import { IssueOptions, Message, ParseOptions, Result } from '../types.js';
import { createIssue } from '../utils.js';
import { ReadonlyShape } from './ReadonlyShape.js';
import { AnyShape, DeepPartialProtocol, InferInput, InferOutput, OptionalDeepPartialShape, Shape } from './Shape.js';

const setCoercibleInputs: readonly unknown[] = Object.freeze([Type.SET, Type.OBJECT, Type.ARRAY, Type.MAP]);

/**
 * The shape of a {@link Set} instance.
 *
 * @template ValueShape The value shape.
 * @group Shapes
 */
export class SetShape<out ValueShape extends AnyShape>
  extends Shape<Set<InferInput<ValueShape>>, Set<InferOutput<ValueShape>>>
  implements DeepPartialProtocol<SetShape<OptionalDeepPartialShape<ValueShape>>>
{
  /**
   * `true` if this shape coerces input values to the required type during parsing, or `false` otherwise.
   */
  isCoercing = false;

  /**
   * The issue options or the issue message.
   */
  protected _options;

  /**
   * Creates a new {@link SetShape} instance.
   *
   * @param valueShape The value shape.
   * @param options The issue options or the issue message.
   * @template ValueShape The value shape.
   */
  constructor(
    /**
     * The value shape.
     */
    readonly valueShape: ValueShape,
    options?: IssueOptions | Message
  ) {
    super();

    this._options = options;
  }

  at(key: unknown): AnyShape | null {
    return toArrayIndex(key) === -1 ? null : this.valueShape;
  }

  deepPartial(): SetShape<OptionalDeepPartialShape<ValueShape>> {
    return new SetShape<any>(toDeepPartialShape(this.valueShape).optional(), this._options);
  }

  /**
   * Marks a {@link Set} as readonly.
   *
   * **Note:** This doesn't have any effect at runtime.
   */
  readonly(): ReadonlyShape<this> {
    return new ReadonlyShape(this);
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

  protected _isAsync(): boolean {
    return this.valueShape.isAsync;
  }

  protected _getInputs(): readonly unknown[] {
    return this.isCoercing ? this.valueShape.inputs.concat(setCoercibleInputs) : setInputs;
  }

  protected _apply(input: any, options: ParseOptions, nonce: number): Result<Set<InferOutput<ValueShape>>> {
    const { valueShape, operations } = this;

    let values = input;

    if (!(input instanceof Set)) {
      if (!this.isCoercing) {
        return [createIssue(CODE_TYPE_SET, input, MESSAGE_TYPE_SET, undefined, options, this._options)];
      }

      values = coerceToSet(input);
    }

    // Allocated only if some values were changed
    let outputValues: unknown[] | null = null;
    let issues = null;
    let childOptions = options;
    let index = -1;

    for (const value of values) {
      const result = valueShape['_apply'](value, childOptions, nonce);

      index++;

      if (result === null) {
        continue;
      }

      if (isArray(result)) {
        unshiftIssuesPath(result, index);
        issues = concatIssues(issues, result);

        if (options.maxIssues !== undefined) {
          if (issues.length >= options.maxIssues) {
            return issues;
          }

          childOptions = reduceMaxIssues(options, childOptions, issues.length);
        }

        continue;
      }

      if (issues === null || operations.length !== 0) {
        outputValues ||= Array.from(values);
        outputValues[index] = result.value;
      }
    }

    const output = outputValues === null ? values : new Set(outputValues);

    return this._applyOperations(input, output, options, issues) as Result;
  }

  protected async _applyAsync(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<Set<InferOutput<ValueShape>>>> {
    if (!this._isAsync()) {
      // Only operations are async
      return this._apply(input, options, nonce);
    }

    const { valueShape, operations } = this;

    let values = input;

    if (!(input instanceof Set)) {
      if (!this.isCoercing) {
        return [createIssue(CODE_TYPE_SET, input, MESSAGE_TYPE_SET, undefined, options, this._options)];
      }

      values = coerceToSet(input);
    }

    const outputValues = Array.from(values);

    let isChanged = false;
    let issues = null;
    let childOptions = options;

    for (let i = 0; i < outputValues.length; ++i) {
      const value = outputValues[i];
      const result: Result = await valueShape['_applyAsync'](value, childOptions, nonce);

      if (result === null) {
        continue;
      }

      if (isArray(result)) {
        unshiftIssuesPath(result, i);
        issues = concatIssues(issues, result);

        if (options.maxIssues !== undefined) {
          if (issues.length >= options.maxIssues) {
            return issues;
          }

          childOptions = reduceMaxIssues(options, childOptions, issues.length);
        }

        continue;
      }

      if (issues === null || operations.length !== 0) {
        isChanged = true;
        outputValues[i] = result.value;
      }
    }

    return this._applyOperations(input, isChanged ? new Set(outputValues) : values, options, issues);
  }
}
