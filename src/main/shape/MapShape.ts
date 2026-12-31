import { coerceToMapEntries } from '../coerce/map.ts';
import { NEVER } from '../coerce/never.ts';
import { CODE_TYPE_MAP, MESSAGE_TYPE_MAP } from '../constants.ts';
import { mapInputs } from '../internal/inputs.ts';
import { isArray } from '../internal/lang.ts';
import { concatIssues, reduceMaxIssues, toDeepPartialShape, unshiftIssuesPath } from '../internal/shapes.ts';
import { Type } from '../Type.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { ReadonlyShape } from './ReadonlyShape.ts';
import type {
  AnyShape,
  DeepPartialProtocol,
  DeepPartialShape,
  InferInput,
  InferOutput,
  OptionalDeepPartialShape,
} from './Shape.ts';
import { Shape } from './Shape.ts';

const mapCoercibleInputs: readonly unknown[] = Object.freeze([Type.MAP, Type.OBJECT, Type.ARRAY, Type.SET]);

/**
 * The shape of a {@link Map} instance.
 *
 * @template TKeyShape The key shape.
 * @template TValueShape The value shape.
 * @group Shapes
 */
export class MapShape<out TKeyShape extends AnyShape, out TValueShape extends AnyShape>
  extends Shape<
    Map<InferInput<TKeyShape>, InferInput<TValueShape>>,
    Map<InferOutput<TKeyShape>, InferOutput<TValueShape>>
  >
  implements DeepPartialProtocol<MapShape<DeepPartialShape<TKeyShape>, OptionalDeepPartialShape<TValueShape>>>
{
  /**
   * The key shape.
   */
  readonly keyShape: TKeyShape;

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
   * Creates a new {@link MapShape} instance.
   *
   * @param keyShape The key shape.
   * @param valueShape The value shape.
   * @param options The issue options or the issue message.
   * @template TKeyShape The key shape.
   * @template TValueShape The value shape.
   */
  constructor(keyShape: TKeyShape, valueShape: TValueShape, options?: IssueOptions | Message) {
    super();

    this.keyShape = keyShape;
    this.valueShape = valueShape;

    this._issueOptions = options;
  }

  at(_key: unknown): AnyShape | null {
    return this.valueShape;
  }

  deepPartial(): MapShape<DeepPartialShape<TKeyShape>, OptionalDeepPartialShape<TValueShape>> {
    const keyShape = toDeepPartialShape(this.keyShape);
    const valueShape = toDeepPartialShape(this.valueShape).optional();

    const shape = new MapShape<any, any>(keyShape, valueShape, this._issueOptions);
    shape.isCoercing = this.isCoercing;
    return shape;
  }

  /**
   * Marks a {@link Map} as readonly.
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
    return this.keyShape.isAsync || this.valueShape.isAsync;
  }

  protected _getInputs(): readonly unknown[] {
    return this.isCoercing ? mapCoercibleInputs : mapInputs;
  }

  protected _apply(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Result<Map<InferOutput<TKeyShape>, InferOutput<TValueShape>>> {
    const { keyShape, valueShape, operations } = this;

    let entries = input;

    if (!(input instanceof Map) && (!this.isCoercing || (entries = coerceToMapEntries(input)) === NEVER)) {
      return [createIssue(CODE_TYPE_MAP, input, MESSAGE_TYPE_MAP, undefined, options, this._issueOptions)];
    }

    // Allocated only if some entries were changed
    let outputEntries: [unknown, unknown][] | null = null;
    let issues = null;
    let childOptions = options;
    let index = -1;

    for (const entry of entries) {
      let key = entry[0];
      let value = entry[1];
      let isChanged = false;

      ++index;

      const keyResult = keyShape['_apply'](key, childOptions, nonce);

      if (keyResult !== null) {
        if (isArray(keyResult)) {
          unshiftIssuesPath(keyResult, key);
          issues = concatIssues(issues, keyResult);

          if (options.maxIssues !== undefined) {
            if (issues.length >= options.maxIssues) {
              return issues;
            }

            childOptions = reduceMaxIssues(options, childOptions, issues.length);
          }
        } else {
          isChanged = true;
          key = keyResult.value;
        }
      }

      const valueResult = valueShape['_apply'](value, childOptions, nonce);

      if (valueResult !== null) {
        if (isArray(valueResult)) {
          unshiftIssuesPath(valueResult, entry[0]);
          issues = concatIssues(issues, valueResult);

          if (options.maxIssues !== undefined) {
            if (issues.length >= options.maxIssues) {
              return issues;
            }

            childOptions = reduceMaxIssues(options, childOptions, issues.length);
          }
        } else {
          isChanged = true;
          value = valueResult.value;
        }
      }

      if (isChanged && (issues === null || operations.length !== 0)) {
        outputEntries ||= Array.from(entries);
        outputEntries[index] = [key, value];
      }
    }

    const output = outputEntries === null && input instanceof Map ? input : new Map(outputEntries || entries);

    return this._applyOperations(input, output, options, issues) as Result;
  }

  protected async _applyAsync(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<Map<InferOutput<TKeyShape>, InferOutput<TValueShape>>>> {
    if (!this._isAsync()) {
      // Only operations are async
      return this._apply(input, options, nonce);
    }

    const { keyShape, valueShape, operations } = this;

    let entries = input;

    if (!(input instanceof Map) && (!this.isCoercing || (entries = coerceToMapEntries(input)) === NEVER)) {
      return [createIssue(CODE_TYPE_MAP, input, MESSAGE_TYPE_MAP, undefined, options, this._issueOptions)];
    }

    const outputEntries: [unknown, unknown][] = Array.from(entries);

    let isOutputChanged = !(input instanceof Map);
    let issues = null;
    let childOptions = options;

    for (let i = 0; i < outputEntries.length; ++i) {
      const entry = outputEntries[i];

      let key = entry[0];
      let value = entry[1];
      let isChanged = false;

      const keyResult: Result = keyShape.isAsync
        ? await keyShape['_applyAsync'](key, childOptions, nonce)
        : keyShape['_apply'](key, childOptions, nonce);

      if (keyResult !== null) {
        if (isArray(keyResult)) {
          unshiftIssuesPath(keyResult, key);
          issues = concatIssues(issues, keyResult);

          if (options.maxIssues !== undefined) {
            if (issues.length >= options.maxIssues) {
              return issues;
            }

            childOptions = reduceMaxIssues(options, childOptions, issues.length);
          }
        } else {
          isChanged = true;
          key = keyResult.value;
        }
      }

      const valueResult: Result = valueShape.isAsync
        ? await valueShape['_applyAsync'](value, childOptions, nonce)
        : valueShape['_apply'](value, childOptions, nonce);

      if (valueResult !== null) {
        if (isArray(valueResult)) {
          unshiftIssuesPath(valueResult, entry[0]);
          issues = concatIssues(issues, valueResult);

          if (options.maxIssues !== undefined) {
            if (issues.length >= options.maxIssues) {
              return issues;
            }

            childOptions = reduceMaxIssues(options, childOptions, issues.length);
          }
        } else {
          isChanged = true;
          value = valueResult.value;
        }
      }

      if (isChanged && (issues === null || operations.length !== 0)) {
        isOutputChanged = true;
        outputEntries[i] = [key, value];
      }
    }

    return this._applyOperations(input, isOutputChanged ? new Map(outputEntries) : input, options, issues);
  }
}
