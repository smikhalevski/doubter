import { coerceToArray } from '../coerce/array.ts';
import { CODE_TYPE_ARRAY, CODE_TYPE_TUPLE, MESSAGE_TYPE_ARRAY, MESSAGE_TYPE_TUPLE } from '../constants.ts';
import { toArrayIndex } from '../internal/arrays.ts';
import { arrayInputs, unknownInputs } from '../internal/inputs.ts';
import { isArray } from '../internal/lang.ts';
import {
  areAsyncShapes,
  concatIssues,
  reduceMaxIssues,
  toDeepPartialShape,
  unshiftIssuesPath,
} from '../internal/shapes.ts';
import { Type } from '../Type.ts';
import type { Issue, IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { ReadonlyShape } from './ReadonlyShape.ts';
import type { AnyShape, DeepPartialProtocol, OptionalDeepPartialShape } from './Shape.ts';
import { Shape } from './Shape.ts';

const arrayCoercibleInputs: readonly unknown[] = Object.freeze([Type.OBJECT, Type.ARRAY, Type.SET, Type.MAP]);

type InferArray<
  THeadShapes extends readonly AnyShape[],
  TRestShape extends AnyShape | null,
  TInferSide extends '$inferInput' | '$inferOutput',
> = [
  ...{ [K in keyof THeadShapes]: THeadShapes[K][TInferSide] },
  ...(TRestShape extends null | undefined ? [] : TRestShape extends Shape ? TRestShape[TInferSide][] : []),
];

type DeepPartialArrayShape<THeadShapes extends readonly AnyShape[], TRestShape extends AnyShape | null> = ArrayShape<
  { [K in keyof THeadShapes]: OptionalDeepPartialShape<THeadShapes[K]> },
  TRestShape extends null | undefined
    ? null
    : TRestShape extends Shape
      ? OptionalDeepPartialShape<TRestShape>
      : TRestShape
>;

/**
 * The shape of an array or a tuple value.
 *
 * | Shape | Input Type | Output Type |
 * | :-- | :-- | :-- |
 * | `ArrayShape<[], null>` | `[]` | `[]` |
 * | `ArrayShape<[], Shape<A, B>>` | `A[]` | `B[]` |
 * | `ArrayShape<​[Shape<A, B>, Shape<X, Y>], null>` | `[A, X]` | `[B, Y]` |
 * | `ArrayShape<​[Shape<A, B>], Shape<X, Y>>` | `[A, ...X[]]` | `[B, ...Y[]]` |
 *
 * @template THeadShapes The array of positioned element shapes.
 * @template TRestShape The shape of rest elements, or `null` if there are no rest elements.
 * @group Shapes
 */
export class ArrayShape<out THeadShapes extends readonly AnyShape[], out TRestShape extends AnyShape | null>
  extends Shape<InferArray<THeadShapes, TRestShape, '$inferInput'>, InferArray<THeadShapes, TRestShape, '$inferOutput'>>
  implements DeepPartialProtocol<DeepPartialArrayShape<THeadShapes, TRestShape>>
{
  /**
   * The array of positioned element shapes.
   */
  readonly headShapes: THeadShapes;

  /**
   * The shape of rest elements or `null` if there are no rest elements.
   */
  readonly restShape: TRestShape;

  /**
   * `true` if this shape coerces input values to the required type during parsing, or `false` otherwise.
   */
  isCoercing = false;

  /**
   * The issue options or the issue message.
   */
  protected _issueOptions;

  /**
   * Creates a new {@link ArrayShape} instance.
   *
   * @param headShapes The array of positioned element shapes.
   * @param restShape The shape of rest elements or `null` if there are no rest elements.
   * @param options The issue options or the issue message.
   * @template THeadShapes The array of positioned element shapes.
   * @template TRestShape The shape of rest elements, or `null` if there are no rest elements.
   */
  constructor(headShapes: THeadShapes, restShape: TRestShape, options?: IssueOptions | Message) {
    super();

    this.headShapes = headShapes;
    this.restShape = restShape;

    this._issueOptions = options;
  }

  at(key: unknown): AnyShape | null {
    const index = toArrayIndex(key);

    if (index === -1) {
      return null;
    }
    if (index < this.headShapes.length) {
      return this.headShapes[index];
    }
    return this.restShape;
  }

  /**
   * Returns an array shape that has rest elements constrained by the given shape.
   *
   * **Note:** This method returns a shape without any operations.
   *
   * @param restShape The shape of rest elements, or `null` if there are no rest elements.
   * @returns The new array shape.
   * @template TShape The shape of rest elements.
   */
  rest<TShape extends AnyShape | null>(restShape: TShape): ArrayShape<THeadShapes, TShape> {
    const shape = new ArrayShape(this.headShapes, restShape, this._issueOptions);
    shape.isCoercing = this.isCoercing;
    return shape;
  }

  deepPartial(): DeepPartialArrayShape<THeadShapes, TRestShape> {
    const headShapes = this.headShapes.map(shape => toDeepPartialShape(shape).optional());

    const restShape = this.restShape !== null ? toDeepPartialShape(this.restShape).optional() : null;

    const shape = new ArrayShape<any, any>(headShapes, restShape, this._issueOptions);
    shape.isCoercing = this.isCoercing;
    return shape;
  }

  /**
   * Makes an array readonly: array elements cannot be added, removed or updated at runtime.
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
    return this.restShape?.isAsync || areAsyncShapes(this.headShapes);
  }

  protected _getInputs(): readonly unknown[] {
    const { headShapes, restShape } = this;

    if (!this.isCoercing) {
      return arrayInputs;
    }
    if (headShapes.length > 1) {
      return arrayCoercibleInputs;
    }
    if (headShapes.length === 1) {
      return headShapes[0].inputs.concat(arrayCoercibleInputs);
    }
    if (restShape !== null) {
      return restShape.inputs.concat(arrayCoercibleInputs);
    }
    return unknownInputs;
  }

  protected _apply(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Result<InferArray<THeadShapes, TRestShape, '$inferOutput'>> {
    const { headShapes, restShape, operations } = this;

    let output = this._toArray(input);
    let issues = null;
    let childOptions = options;

    if (output === null) {
      return [this._createTypeIssue(input, options)];
    }

    const headShapesLength = headShapes.length;
    const outputLength = output.length;

    for (let i = 0; i < outputLength; ++i) {
      const value = output[i];
      const valueShape = i < headShapesLength ? headShapes[i] : restShape!;
      const result = valueShape['_apply'](value, childOptions, nonce);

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
        if (input === output) {
          output = input.slice(0) as unknown[];
        }

        output[i] = result.value;
      }
    }

    return this._applyOperations(input, output, options, issues) as Result;
  }

  protected async _applyAsync(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<InferArray<THeadShapes, TRestShape, '$inferOutput'>>> {
    if (!this._isAsync()) {
      // Only operations are async
      return this._apply(input, options, nonce);
    }

    const { headShapes, restShape, operations } = this;

    let output = this._toArray(input);
    let issues = null;
    let childOptions = options;

    if (output === null) {
      return [this._createTypeIssue(input, options)];
    }

    const headShapesLength = headShapes.length;
    const outputLength = output.length;

    for (let i = 0; i < outputLength; ++i) {
      const value = output[i];
      const valueShape = i < headShapesLength ? headShapes[i] : restShape!;
      const result: Result = valueShape.isAsync
        ? await valueShape['_applyAsync'](value, childOptions, nonce)
        : valueShape['_apply'](value, childOptions, nonce);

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
        if (input === output) {
          output = input.slice(0) as unknown[];
        }

        output[i] = result.value;
      }
    }

    return this._applyOperations(input, output, options, issues);
  }

  /**
   * Returns the input array, the array to which the input was coerced, or `null` if the input isn't an array of
   * the required length.
   */
  private _toArray(input: unknown): unknown[] | null {
    const { headShapes, restShape } = this;

    let output;

    if (isArray(input)) {
      output = input;
    } else if (this.isCoercing) {
      output = coerceToArray(input);
    } else {
      return null;
    }

    if (output.length < headShapes.length || (restShape === null && output.length !== headShapes.length)) {
      return null;
    }

    return output;
  }

  private _createTypeIssue(input: unknown, options: ParseOptions): Issue {
    const { length } = this.headShapes;

    if (length !== 0 || this.restShape === null) {
      return createIssue(CODE_TYPE_TUPLE, input, MESSAGE_TYPE_TUPLE, length, options, this._issueOptions);
    }

    return createIssue(CODE_TYPE_ARRAY, input, MESSAGE_TYPE_ARRAY, undefined, options, this._issueOptions);
  }
}
