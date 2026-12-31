import { coerceToSet } from '../coerce/array.ts';
import { CODE_TYPE_SET, MESSAGE_TYPE_SET } from '../constants.ts';
import { toArrayIndex } from '../internal/arrays.ts';
import { setInputs } from '../internal/inputs.ts';
import { isArray } from '../internal/lang.ts';
import { concatIssues, reduceMaxIssues, toDeepPartialShape, unshiftIssuesPath } from '../internal/shapes.ts';
import { Type } from '../Type.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { ReadonlyShape } from './ReadonlyShape.ts';
import type { AnyShape, DeepPartialProtocol, InferInput, InferOutput, OptionalDeepPartialShape } from './Shape.ts';
import { Shape } from './Shape.ts';

const setCoercibleInputs: readonly unknown[] = Object.freeze([Type.SET, Type.OBJECT, Type.ARRAY, Type.MAP]);

/**
 * The shape of a {@link Set} instance.
 *
 * @template TValueShape The value shape.
 * @group Shapes
 */
export class SetShape<out TValueShape extends AnyShape>
  extends Shape<Set<InferInput<TValueShape>>, Set<InferOutput<TValueShape>>>
  implements DeepPartialProtocol<SetShape<OptionalDeepPartialShape<TValueShape>>>
{
  /**
   * The value shape.
   */
  readonly valueShape: TValueShape;

  /**
   * `true` if this shape coerces input values to the required type during parsing, or `false` otherwise.
   */
  isCoercing = false;

  /**
   * The issue options or the issue message.
   */
  protected _issueOptions;

  /**
   * Creates a new {@link SetShape} instance.
   *
   * @param valueShape The value shape.
   * @param options The issue options or the issue message.
   * @template TValueShape The value shape.
   */
  constructor(valueShape: TValueShape, options?: IssueOptions | Message) {
    super();

    this.valueShape = valueShape;

    this._issueOptions = options;
  }

  at(key: unknown): AnyShape | null {
    return toArrayIndex(key) === -1 ? null : this.valueShape;
  }

  deepPartial(): SetShape<OptionalDeepPartialShape<TValueShape>> {
    const shape = new SetShape<any>(toDeepPartialShape(this.valueShape).optional(), this._issueOptions);
    shape.isCoercing = this.isCoercing;
    return shape;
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

  protected _apply(input: any, options: ParseOptions, nonce: number): Result<Set<InferOutput<TValueShape>>> {
    const { valueShape, operations } = this;

    let valueSet = input;

    if (!(input instanceof Set)) {
      if (!this.isCoercing) {
        return [createIssue(CODE_TYPE_SET, input, MESSAGE_TYPE_SET, undefined, options, this._issueOptions)];
      }

      valueSet = coerceToSet(input);
    }

    // Allocated only if some values were changed
    let outputValues: unknown[] | null = null;
    let issues = null;
    let childOptions = options;
    let index = -1;

    for (const value of valueSet) {
      const result = valueShape['_apply'](value, childOptions, nonce);

      ++index;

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
        outputValues ||= Array.from(valueSet);
        outputValues[index] = result.value;
      }
    }

    const output = outputValues === null ? valueSet : new Set(outputValues);

    return this._applyOperations(input, output, options, issues) as Result;
  }

  protected async _applyAsync(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<Set<InferOutput<TValueShape>>>> {
    if (!this._isAsync()) {
      // Only operations are async
      return this._apply(input, options, nonce);
    }

    const { valueShape, operations } = this;

    let valueSet = input;

    if (!(input instanceof Set)) {
      if (!this.isCoercing) {
        return [createIssue(CODE_TYPE_SET, input, MESSAGE_TYPE_SET, undefined, options, this._issueOptions)];
      }

      valueSet = coerceToSet(input);
    }

    const outputValues = Array.from(valueSet);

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

    return this._applyOperations(input, isChanged ? new Set(outputValues) : valueSet, options, issues);
  }
}
