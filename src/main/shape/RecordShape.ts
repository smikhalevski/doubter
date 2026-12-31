import { CODE_TYPE_OBJECT, MESSAGE_TYPE_OBJECT } from '../constants.ts';
import { objectInputs } from '../internal/inputs.ts';
import { isArray, isObject } from '../internal/lang.ts';
import { cloneRecord, restorePrototype, setProperty } from '../internal/objects.ts';
import { concatIssues, reduceMaxIssues, toDeepPartialShape, unshiftIssuesPath } from '../internal/shapes.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { ReadonlyShape } from './ReadonlyShape.ts';
import type { AnyShape, DeepPartialProtocol, InferInput, InferOutput, OptionalDeepPartialShape } from './Shape.ts';
import { Shape } from './Shape.ts';

/**
 * When this shape is used, keys of a record aren't checked.
 */
export const anyKeyShape = new Shape();

/**
 * The shape that describes an object with string keys and values that conform the given shape.
 *
 * @template TKeyShape The shape of record keys.
 * @template TValueShape The shape of record values.
 * @group Shapes
 */
export class RecordShape<TKeyShape extends Shape<string, PropertyKey>, TValueShape extends AnyShape>
  extends Shape<
    Record<InferInput<TKeyShape>, InferInput<TValueShape>>,
    Record<InferOutput<TKeyShape>, InferOutput<TValueShape>>
  >
  implements DeepPartialProtocol<RecordShape<TKeyShape, OptionalDeepPartialShape<TValueShape>>>
{
  /**
   * The shape of record keys.
   */
  readonly keyShape: TKeyShape;

  /**
   * The shape of record values.
   */
  readonly valueShape: TValueShape;

  /**
   * The issue options or the issue message.
   */
  protected _issueOptions;

  /**
   * Creates a new {@link RecordShape} instance.
   *
   * @param keyShape The shape of record keys.
   * @param valueShape The shape of record values.
   * @param options The issue options or the issue message.
   * @template TKeyShape The shape of record keys.
   * @template TValueShape The shape of record values.
   */
  constructor(keyShape: TKeyShape, valueShape: TValueShape, options?: IssueOptions | Message) {
    super();

    this.keyShape = keyShape;
    this.valueShape = valueShape;

    this._issueOptions = options;
  }

  at(key: unknown): AnyShape | null {
    return typeof key === 'string' || typeof key === 'number' ? this.valueShape : null;
  }

  deepPartial(): RecordShape<TKeyShape, OptionalDeepPartialShape<TValueShape>> {
    return new RecordShape<any, any>(this.keyShape, toDeepPartialShape(this.valueShape).optional(), this._issueOptions);
  }

  /**
   * Makes a record readonly: properties cannot be added, removed or updated at runtime.
   */
  readonly(): ReadonlyShape<this> {
    return new ReadonlyShape(this);
  }

  protected _isAsync(): boolean {
    return this.keyShape.isAsync || this.valueShape.isAsync;
  }

  protected _getInputs(): readonly unknown[] {
    return objectInputs;
  }

  protected _apply(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Result<Record<InferOutput<TKeyShape>, InferOutput<TValueShape>>> {
    if (!isObject(input)) {
      return [createIssue(CODE_TYPE_OBJECT, input, MESSAGE_TYPE_OBJECT, undefined, options, this._issueOptions)];
    }

    const { keyShape, valueShape, operations } = this;

    let output = input;
    let issues = null;
    let childOptions = options;
    let index = -1;

    for (const inputKey in input) {
      let key: PropertyKey = inputKey;
      let value = input[inputKey];
      let isChanged = input !== output;

      ++index;

      if (keyShape !== anyKeyShape) {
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
      }

      const valueResult = valueShape['_apply'](value, childOptions, nonce);

      if (valueResult !== null) {
        if (isArray(valueResult)) {
          unshiftIssuesPath(valueResult, inputKey);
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
        if (input === output) {
          output = cloneRecord(input, index);
        }

        setProperty(output, key, value);
      }
    }

    if (input !== output) {
      output = restorePrototype(input, output);
    }

    return this._applyOperations(input, output, options, issues) as Result;
  }

  protected async _applyAsync(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<Record<InferOutput<TKeyShape>, InferOutput<TValueShape>>>> {
    if (!this._isAsync()) {
      // Only operations are async
      return this._apply(input, options, nonce);
    }

    if (!isObject(input)) {
      return [createIssue(CODE_TYPE_OBJECT, input, MESSAGE_TYPE_OBJECT, undefined, options, this._issueOptions)];
    }

    const { keyShape, valueShape, operations } = this;

    let output = input;
    let issues = null;
    let childOptions = options;
    let index = -1;

    for (const inputKey in input) {
      let key: PropertyKey = inputKey;
      let value = input[inputKey];
      let isChanged = input !== output;

      ++index;

      if (keyShape !== anyKeyShape) {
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
      }

      const valueResult: Result = valueShape.isAsync
        ? await valueShape['_applyAsync'](value, childOptions, nonce)
        : valueShape['_apply'](value, childOptions, nonce);

      if (valueResult !== null) {
        if (isArray(valueResult)) {
          unshiftIssuesPath(valueResult, inputKey);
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
        if (input === output) {
          output = cloneRecord(input, index);
        }

        setProperty(output, key, value);
      }
    }

    if (input !== output) {
      output = restorePrototype(input, output);
    }

    return this._applyOperations(input, output, options, issues);
  }
}
