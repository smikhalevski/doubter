import {
  CODE_ANY_DENY,
  CODE_ANY_EXCLUDE,
  CODE_ANY_REFINE,
  MESSAGE_ANY_DENY,
  MESSAGE_ANY_EXCLUDE,
  MESSAGE_ANY_REFINE,
} from '../constants.ts';
import { unknownInputs } from '../internal/inputs.ts';
import { isArray, isEqual, isObjectLike } from '../internal/lang.ts';
import { defineReadonlyProperty } from '../internal/objects.ts';
import type { Promisify } from '../internal/shapes.ts';
import {
  adaptCheckResult,
  AlterOperation,
  cacheMessage,
  captureIssues,
  composeOperations,
  CustomOperation,
  defaultParseOptions,
  nextNonce,
  ok,
  singleIssueParseOptions,
  throwSyncUnsupported,
  toDeepPartialShape,
} from '../internal/shapes.ts';
import { unionTypes } from '../internal/types.ts';
import { Type } from '../Type.ts';
import type {
  Any,
  CheckResult,
  Err,
  Issue,
  IssueOptions,
  Message,
  Ok,
  Operation,
  OperationCallback,
  OperationOptions,
  ParameterizedOperationOptions,
  ParameterizedRefineOptions,
  ParseOptions,
  RefineOptions,
  RefinePredicate,
  Result,
} from '../types.ts';
import { createIssue, toIssueOptions } from '../utils.ts';
import { ValidationError } from '../ValidationError.ts';

/**
 * Extracts the shape input type.
 *
 * @template TShape The shape from which the input type must be inferred.
 * @group Type Inference
 */
export type InferInput<TShape extends AnyShape> = TShape['$inferInput'];

/**
 * Extracts the shape output type.
 *
 * @template TShape The shape from which the output type must be inferred.
 * @group Type Inference
 */
export type InferOutput<TShape extends AnyShape> = TShape['$inferOutput'];

/**
 * Excludes `U` from `T` only if `U` is a type of a single value: a literal, a unique symbol, `null` or `undefined`.
 *
 * A value is compared by its identity, so an object type, a primitive type or a union describes more values than the
 * one that is excluded.
 */
// prettier-ignore
type ExcludeLiteral<T, U> =
  [U] extends [object] ? T :
  number extends U ? T :
  string extends U ? T :
  symbol extends U ? T :
  bigint extends U ? T :
  IsUnion<U> extends true ? T :
  Exclude<T, U>;

/**
 * `true` if `T` is a union, or `false` otherwise.
 */
type IsUnion<T, U = T> = T extends U ? ([U] extends [T] ? false : true) : never;

/**
 * A shape should implement {@link DeepPartialProtocol} to support conversion to a deep partial alternative.
 *
 * @template TShape The deep partial alternative of the shape.
 * @group Other
 */
export interface DeepPartialProtocol<TShape extends AnyShape> {
  /**
   * Converts the shape and its child shapes to deep partial alternatives.
   *
   * **Note:** This method returns a shape without any operations.
   *
   * @returns The deep partial clone of the shape.
   */
  deepPartial(): TShape;
}

/**
 * An arbitrary shape.
 *
 * @group Shapes
 */
export type AnyShape = Shape | Shape<never>;

/**
 * Returns the shape that refines the shape output.
 *
 * Methods of the base shape preserve the refinement, unless the output of the base shape would change the refined
 * value when intersected with it, as `any` does.
 *
 * @template TShape The base shape.
 * @template TRefinedValue The refined output value.
 * @group Shapes
 */
// prettier-ignore
export type RefineShape<TShape extends AnyShape, TRefinedValue> = Shape<InferInput<TShape>, TRefinedValue> & (
  IsSame<MergeIntersections<TRefinedValue>, MergeIntersections<TRefinedValue & InferOutput<TShape>>> extends true ? TShape :
  Omit<TShape, keyof Shape>
);

/**
 * `true` if `T` and `U` are the same type, or `false` otherwise. `any` is the same type only as `any`.
 */
type IsSame<T, U> = (<V>() => V extends T ? 1 : 2) extends <V>() => V extends U ? 1 : 2 ? true : false;

/**
 * Merges intersections of objects, arrays and tuples that `T` consists of, so `{ aaa: 'aaa' } & { aaa: string }`
 * becomes `{ aaa: 'aaa' }`.
 *
 * The result is intended only for a comparison with another merged type: methods of arrays are left out.
 */
// prettier-ignore
type MergeIntersections<T> =
  T extends Function ? T :
  T extends readonly unknown[] ? { [K in keyof T as T[K] extends Function ? never : K]: MergeIntersections<T[K]> } :
  T extends object ? { [K in keyof T]: MergeIntersections<T[K]> } :
  T;

/**
 * Returns the shape that brand the shape input and output.
 *
 * @template TShape The base shape.
 * @template TInputBrand The brand intersected with the input.
 * @template TOutputBrand The brand intersected with the output.
 * @group Shapes
 */
export type BrandShape<TShape extends AnyShape, TInputBrand, TOutputBrand> = Shape<
  InferInput<TShape> & TInputBrand,
  InferOutput<TShape> & TOutputBrand
> &
  TShape;

/**
 * Returns the deep partial alternative of the shape if it implements {@link DeepPartialProtocol}, or returns shape as
 * is if it doesn't.
 *
 * @template TShape The shape to convert to a deep partial alternative.
 * @group Shapes
 */
export type DeepPartialShape<TShape extends AnyShape> = TShape extends DeepPartialProtocol<infer T> ? T : TShape;

/**
 * Shape that is both optional and deep partial.
 *
 * @template TShape The shape to convert to an optional deep partial alternative.
 * @group Shapes
 */
export type OptionalDeepPartialShape<TShape extends AnyShape> = AllowShape<DeepPartialShape<TShape>, undefined>;

/**
 * Shortcut for {@link ReplaceShape} that allows the same value as both an input and an output.
 *
 * @template TShape The shape that parses the input without the replaced value.
 * @template TAllowedValue The value that is allowed as an input and output.
 * @see {@link Shape.allow}
 * @group Shapes
 */
export type AllowShape<TShape extends AnyShape, TAllowedValue> = ReplaceShape<TShape, TAllowedValue, TAllowedValue>;

/**
 * Shortcut for {@link ExcludeShape} that doesn't impose the exclusion on the type level.
 *
 * @template TBaseShape The base shape.
 * @template TExcludedShape The shape to which the output must not conform.
 * @see {@link Shape.not}
 * @group Shapes
 */
export interface NotShape<out TBaseShape extends AnyShape, out TExcludedShape extends AnyShape>
  extends
    Shape<InferInput<TBaseShape>, InferOutput<TBaseShape>>,
    DeepPartialProtocol<NotShape<DeepPartialShape<TBaseShape>, TExcludedShape>> {
  /**
   * The base shape.
   */
  readonly baseShape: TBaseShape;

  /**
   * The shape to which the output must not conform.
   */
  readonly excludedShape: TExcludedShape;
}

/**
 * The baseline shape implementation.
 *
 * @template TInputValue The input value.
 * @template TOutputValue The output value.
 * @group Shapes
 */
export class Shape<out TInputValue = any, out TOutputValue = TInputValue> {
  /**
   * The shape input type.
   *
   * @internal
   */
  declare readonly ['$inferInput']: TInputValue;

  /**
   * The shape output type.
   *
   * @internal
   */
  declare readonly ['$inferOutput']: TOutputValue;

  /**
   * The dictionary of shape annotations.
   *
   * @see {@link Shape.annotate}
   */
  annotations: Record<string, any> = {};

  /**
   * The array of operations that are applied to the shape output.
   *
   * @see {@link Shape.addOperation}
   * @see [Operations](https://megastack.dev/doubter#operations)
   */
  operations: readonly Operation[] = [];

  /**
   * Returns a sub-shape that describes a value associated with the given property name, or `null` if there's no such
   * sub-shape.
   *
   * @param key The key for which the sub-shape must be retrieved.
   * @returns The sub-shape or `null` if there's no such key in the shape.
   */
  at(key: unknown): AnyShape | null;

  at(_key: unknown): AnyShape | null {
    return null;
  }

  /**
   * Returns `true` if the shape accepts given input type or value, or `false` otherwise.
   *
   * @param input The type or value that must be checked.
   */
  accepts(input: unknown): boolean {
    const { inputs } = this;

    return inputs.includes(Type.UNKNOWN) || inputs.includes(input) || inputs.includes(Type.of(input));
  }

  /**
   * Adds annotations to the shape.
   *
   * @param annotations Annotations to add.
   * @returns The clone of the shape with the updated annotations.
   * @see {@link Shape.annotations}
   */
  annotate(annotations: Record<string, any>): this {
    const shape = this._clone();
    shape.annotations = { ...this.annotations, ...annotations };
    return shape;
  }

  /**
   * Adds a synchronous operation to the shape.
   *
   * @param cb The callback that synchronously applies an operation to the shape output value. If a callback returns an
   * empty array, it is considered that no issues have occurred.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @template TParam The param that is passed to the operation when it is applied.
   * @see [Operations](https://megastack.dev/doubter#operations)
   */
  addOperation<TParam>(
    cb: OperationCallback<Result<TOutputValue>, TOutputValue, TParam>,
    options: ParameterizedOperationOptions<TParam>
  ): this;

  /**
   * Adds a synchronous operation to the shape.
   *
   * @param cb The callback that synchronously applies an operation to the shape output value. If a callback returns an
   * empty array, it is considered that no issues have occurred.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @see [Operations](https://megastack.dev/doubter#operations)
   */
  addOperation(cb: OperationCallback<Result<TOutputValue>, TOutputValue, undefined>, options?: OperationOptions): this;

  addOperation(cb: OperationCallback, options: OperationOptions = {}): this {
    const { type = cb, param, tolerance = 'auto' } = options;

    return this._addOperation(new CustomOperation(type, param, false, tolerance, cb));
  }

  /**
   * Adds an asynchronous operation to the shape.
   *
   * @param cb The callback that asynchronously applies an operation to the shape output value. If promise resolves with
   * an empty array, it is considered that no issues have occurred.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @template TParam The param that is passed to the operation when it is applied.
   * @see [Operations](https://megastack.dev/doubter#operations)
   */
  addAsyncOperation<TParam>(
    cb: OperationCallback<PromiseLike<Result<TOutputValue>>, TOutputValue, TParam>,
    options: ParameterizedOperationOptions<TParam>
  ): this;

  /**
   * Adds an asynchronous operation to the shape.
   *
   * @param cb The callback that asynchronously applies an operation to the shape output value. If promise resolves with
   * an empty array, it is considered that no issues have occurred.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @see [Operations](https://megastack.dev/doubter#operations)
   */
  addAsyncOperation(
    cb: OperationCallback<PromiseLike<Result<TOutputValue>>, TOutputValue, undefined>,
    options?: OperationOptions
  ): this;

  addAsyncOperation(cb: OperationCallback, options: OperationOptions = {}): this {
    const { type = cb, param, tolerance = 'auto' } = options;

    return this._addOperation(new CustomOperation(type, param, true, tolerance, cb));
  }

  /**
   * Adds {@link Shape.addOperation a synchronous operation} that checks that the shape output satisfies a requirement.
   *
   * The callback must return `null` or `undefined` if value is valid, or an {@link Issue issue} or an array of issues
   * if value is invalid. If a callback returns an empty array, it is considered that no issues have occurred.
   *
   * @param cb The callback that checks that a value satisfies a requirement and returns issues if it doesn't.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @template TParam The param that is passed to the operation when it is applied.
   * @see {@link Shape.refine}
   * @see {@link Shape.checkAsync}
   * @see [Checks](https://megastack.dev/doubter#checks)
   */
  check<TParam>(
    cb: OperationCallback<CheckResult, TOutputValue, TParam>,
    options: ParameterizedOperationOptions<TParam>
  ): this;

  /**
   * Adds {@link Shape.addOperation a synchronous operation} that checks that the shape output satisfies a requirement.
   *
   * The callback must return `null` or `undefined` if value is valid, or an {@link Issue issue} or an array of issues
   * if value is invalid. If a callback returns an empty array, it is considered that no issues have occurred.
   *
   * @param cb The callback that checks that a value satisfies a requirement and returns issues if it doesn't.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @see {@link Shape.refine}
   * @see {@link Shape.checkAsync}
   * @see [Checks](https://megastack.dev/doubter#checks)
   */
  check(cb: OperationCallback<CheckResult, TOutputValue, undefined>, options?: OperationOptions): this;

  check(cb: OperationCallback<CheckResult>, options: OperationOptions = {}): this {
    const { type = cb, param, tolerance = 'auto' } = options;

    const callback: OperationCallback<Result> = (value, param, options) => adaptCheckResult(cb(value, param, options));

    return this._addOperation({ type, param, isAsync: false, tolerance, callback });
  }

  /**
   * Adds {@link Shape.addAsyncOperation an asynchronous operation} that checks that the shape output satisfies a
   * requirement.
   *
   * The callback must return a promise that is resolved with `null` or `undefined` if value is valid, or an
   * {@link Issue issue} or an array of issues if value is invalid. If promise resolves with an empty array, it is
   * considered that no issues have occurred.
   *
   * @param cb The callback that checks that a value satisfies a requirement and returns issues if it doesn't.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @template TParam The param that is passed to the operation when it is applied.
   * @see {@link Shape.check}
   * @see {@link Shape.refineAsync}
   * @see [Checks](https://megastack.dev/doubter#checks)
   */
  checkAsync<TParam>(
    cb: OperationCallback<PromiseLike<CheckResult>, TOutputValue, TParam>,
    options: ParameterizedOperationOptions<TParam>
  ): this;

  /**
   * Adds {@link Shape.addAsyncOperation an asynchronous operation} that checks that the shape output satisfies a
   * requirement.
   *
   * The callback must return a promise that is resolved with `null` or `undefined` if value is valid, or an
   * {@link Issue issue} or an array of issues if value is invalid. If promise resolves with an empty array, it is
   * considered that no issues have occurred.
   *
   * @param cb The callback that checks that a value satisfies a requirement and returns issues if it doesn't.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @see {@link Shape.check}
   * @see {@link Shape.refineAsync}
   * @see [Checks](https://megastack.dev/doubter#checks)
   */
  checkAsync(
    cb: OperationCallback<PromiseLike<CheckResult>, TOutputValue, undefined>,
    options?: OperationOptions
  ): this;

  checkAsync(cb: OperationCallback<PromiseLike<CheckResult>>, options: OperationOptions = {}): this {
    const { type = cb, param, tolerance = 'auto' } = options;

    const callback: OperationCallback<PromiseLike<Result>> = (value, param, options) =>
      cb(value, param, options).then(adaptCheckResult);

    return this._addOperation({ type, param, isAsync: true, tolerance, callback });
  }

  /**
   * Returns the shape as is, since there is no brand to add.
   */
  brand(): this;

  // The shape that brand and refine return is built from the type parameter TShape, which is the type of the shape the
  // method is called on. When the compiler checks that a shape is assignable to another shape, it erases type
  // parameters of methods, so the intersection isn't built for every shape in a project.

  /**
   * Returns a shape that narrows both the input and output type.
   *
   * @returns The shape with the narrowed input and output.
   * @template TInputBrand The brand intersected with the input.
   * @template TOutputBrand The brand intersected with the output.
   * @template TShape The branded shape.
   */
  brand<TInputBrand, TOutputBrand, TShape extends AnyShape = this>(): BrandShape<TShape, TInputBrand, TOutputBrand>;

  /**
   * Returns a shape that narrows the output type.
   *
   * @returns The shape with the narrowed output.
   * @template TOutputBrand The brand intersected with the output.
   * @template TShape The branded shape.
   */
  brand<TOutputBrand, TShape extends AnyShape = this>(): BrandShape<TShape, unknown, TOutputBrand>;

  brand() {
    return this;
  }

  /**
   * Adds {@link Shape.addOperation a synchronous operation} that refines the shape output type with the
   * [narrowing predicate](https://www.typescriptlang.org/docs/handbook/2/narrowing.html).
   *
   * @param cb The predicate that returns `true` if the value conforms the required type, or `false` otherwise.
   * @param options The operation options.
   * @returns The shape with the narrowed output.
   * @template TRefinedValue The narrowed output value.
   * @template TParam The param that is passed to the operation when it is applied.
   * @template TShape The refined shape.
   * @see {@link Shape.check}
   * @see {@link Shape.refineAsync}
   * @see [Refinements](https://megastack.dev/doubter#refinements)
   */
  refine<TRefinedValue extends TOutputValue, TParam, TShape extends AnyShape = this>(
    this: TShape,
    cb: RefinePredicate<TOutputValue, TRefinedValue, TParam>,
    options: ParameterizedRefineOptions<TParam>
  ): RefineShape<TShape, TRefinedValue>;

  /**
   * Adds {@link Shape.addOperation a synchronous operation} that refines the shape output type with the
   * [narrowing predicate](https://www.typescriptlang.org/docs/handbook/2/narrowing.html).
   *
   * @param cb The predicate that returns `true` if the value conforms the required type, or `false` otherwise.
   * @param options The operation options or the issue message.
   * @returns The shape with the narrowed output.
   * @template TRefinedValue The narrowed output value.
   * @template TShape The refined shape.
   * @see {@link Shape.check}
   * @see {@link Shape.refineAsync}
   * @see [Refinements](https://megastack.dev/doubter#refinements)
   */
  refine<TRefinedValue extends TOutputValue, TShape extends AnyShape = this>(
    this: TShape,
    cb: RefinePredicate<TOutputValue, TRefinedValue, undefined>,
    options?: RefineOptions | Message
  ): RefineShape<TShape, TRefinedValue>;

  /**
   * Adds {@link Shape.addOperation a synchronous operation} that checks that the output value conforms the predicate.
   *
   * @param cb The predicate that returns truthy result if the value is valid, or returns falsy result otherwise.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @template TParam The param that is passed to the operation when it is applied.
   * @see {@link Shape.check}
   * @see {@link Shape.refineAsync}
   * @see [Refinements](https://megastack.dev/doubter#refinements)
   */
  refine<TParam>(
    cb: OperationCallback<unknown, TOutputValue, TParam>,
    options: ParameterizedRefineOptions<TParam>
  ): this;

  /**
   * Adds {@link Shape.addOperation a synchronous operation} that checks that the output value conforms the predicate.
   *
   * @param cb The predicate that returns truthy result if the value is valid, or returns falsy result otherwise.
   * @param options The operation options or the issue message.
   * @returns The clone of the shape.
   * @see {@link Shape.check}
   * @see {@link Shape.refineAsync}
   * @see [Refinements](https://megastack.dev/doubter#refinements)
   */
  refine(cb: OperationCallback<unknown, TOutputValue, undefined>, options?: RefineOptions | Message): this;

  refine(cb: OperationCallback<unknown>, issueOptions?: RefineOptions | Message): Shape {
    const { type = cb, param, tolerance = 'auto', code = CODE_ANY_REFINE } = toIssueOptions(issueOptions);

    const callback: OperationCallback<Result> = (value, param, options) => {
      if (cb(value, param, options)) {
        return null;
      }

      return [createIssue(code, value, MESSAGE_ANY_REFINE, cb, options, issueOptions)];
    };

    return this._addOperation({ type, param, isAsync: false, tolerance, callback });
  }

  /**
   * Adds {@link Shape.addAsyncOperation an asynchronous operation} that checks that the output value conforms the
   * predicate.
   *
   * @param cb The predicate that returns a promise that resolves with a truthy result if the value is valid, or a falsy
   * result otherwise.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @template TParam The param that is passed to the operation when it is applied.
   * @see {@link Shape.checkAsync}
   * @see {@link Shape.refine}
   * @see [Refinements](https://megastack.dev/doubter#refinements)
   */
  refineAsync<TParam>(
    cb: OperationCallback<PromiseLike<unknown>, TOutputValue, TParam>,
    options: ParameterizedRefineOptions<TParam>
  ): this;

  /**
   * Adds {@link Shape.addAsyncOperation an asynchronous operation} that checks that the output value conforms the
   * predicate.
   *
   * @param cb The predicate that returns a promise that resolves with a truthy result if the value is valid, or a falsy
   * result otherwise.
   * @param options The operation options or the issue message.
   * @returns The clone of the shape.
   * @see {@link Shape.checkAsync}
   * @see {@link Shape.refine}
   * @see [Refinements](https://megastack.dev/doubter#refinements)
   */
  refineAsync(
    cb: OperationCallback<PromiseLike<unknown>, TOutputValue, undefined>,
    options?: RefineOptions | Message
  ): this;

  refineAsync(cb: OperationCallback<PromiseLike<unknown>>, issueOptions?: RefineOptions | Message): Shape {
    const { type = cb, param, tolerance = 'auto', code = CODE_ANY_REFINE } = toIssueOptions(issueOptions);

    const callback: OperationCallback<PromiseLike<Result>> = (value, param, options) =>
      cb(value, param, options).then(result => {
        if (result) {
          return null;
        }

        return [createIssue(code, value, MESSAGE_ANY_REFINE, cb, options, issueOptions)];
      });

    return this._addOperation({ type, param, isAsync: true, tolerance, callback });
  }

  /**
   * Adds {@link Shape.addOperation a synchronous operation} that alters the output value without changing its type.
   *
   * If you want to change the base type, consider using {@link Shape.convert}.
   *
   * @param cb The callback that alters the shape output. Throw a {@link ValidationError} to notify that the alteration
   * cannot be successfully completed.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @template TParam The param that is passed to the operation when it is applied.
   * @see {@link Shape.convert}
   * @see {@link Shape.alterAsync}
   * @see [Alterations](https://megastack.dev/doubter#alterations)
   */
  alter<TParam>(
    cb: OperationCallback<TOutputValue, TOutputValue, TParam>,
    options: ParameterizedOperationOptions<TParam>
  ): this;

  /**
   * Adds {@link Shape.addOperation a synchronous operation} that alters the output value without changing its type.
   *
   * If you want to change the base type, consider using {@link Shape.convert}.
   *
   * @param cb The callback that alters the shape output. Throw a {@link ValidationError} to notify that the alteration
   * cannot be successfully completed.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @see {@link Shape.convert}
   * @see {@link Shape.alterAsync}
   * @see [Alterations](https://megastack.dev/doubter#alterations)
   */
  alter(cb: OperationCallback<TOutputValue, TOutputValue, undefined>, options?: OperationOptions): this;

  alter(cb: OperationCallback<TOutputValue>, options: OperationOptions = {}): Shape {
    const { type = cb, param, tolerance = 'auto' } = options;

    const callback: OperationCallback<Result> = (value, param, options) => {
      const output = cb(value, param, options);

      return isEqual(value, output) ? null : ok(output);
    };

    return this._addOperation(new AlterOperation(type, param, tolerance, callback, cb));
  }

  /**
   * Adds {@link Shape.addAsyncOperation an asynchronous operation} that alters the output value without changing its
   * type.
   *
   * If you want to change the base type, consider using {@link Shape.convertAsync}.
   *
   * @param cb The callback that alters the shape output. Throw a {@link ValidationError} to notify that the alteration
   * cannot be successfully completed.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @template TParam The param that is passed to the operation when it is applied.
   * @see {@link Shape.convertAsync}
   * @see {@link Shape.alter}
   * @see [Alterations](https://megastack.dev/doubter#alterations)
   */
  alterAsync<TParam>(
    cb: OperationCallback<PromiseLike<TOutputValue>, TOutputValue, TParam>,
    options: ParameterizedOperationOptions<TParam>
  ): this;

  /**
   * Adds {@link Shape.addAsyncOperation an asynchronous operation} that alters the output value without changing its
   * type.
   *
   * If you want to change the base type, consider using {@link Shape.convertAsync}.
   *
   * @param cb The callback that alters the shape output. Throw a {@link ValidationError} to notify that the alteration
   * cannot be successfully completed.
   * @param options The operation options.
   * @returns The clone of the shape.
   * @see {@link Shape.convertAsync}
   * @see {@link Shape.alter}
   * @see [Alterations](https://megastack.dev/doubter#alterations)
   */
  alterAsync(
    cb: OperationCallback<PromiseLike<TOutputValue>, TOutputValue, undefined>,
    options?: OperationOptions
  ): this;

  alterAsync(cb: OperationCallback<PromiseLike<TOutputValue>>, options: OperationOptions = {}): Shape {
    const { type = cb, param, tolerance = 'auto' } = options;

    const callback: OperationCallback<PromiseLike<Result>> = (value, param, options) =>
      cb(value, param, options).then(ok);

    return this._addOperation({ type, param, isAsync: true, tolerance, callback });
  }

  /**
   * Synchronously converts the output value of the shape.
   *
   * If you don't want to change the base type, consider using {@link Shape.alter}.
   *
   * @param cb The callback that converts the input value. Throw a {@link ValidationError} to notify that the conversion
   * cannot be successfully completed.
   * @returns The shape that converts the output.
   * @template TConvertedValue The value returned from the callback that converts the output value of this shape.
   * @see {@link Shape.convertAsync}
   * @see {@link Shape.alter}
   */
  convert<TConvertedValue>(
    /**
     * @param value The shape output value.
     * @param options Parsing options.
     */
    cb: (value: TOutputValue, options: ParseOptions) => TConvertedValue
  ): Shape<TInputValue, TConvertedValue> {
    return new ConvertPipeShape(this, new ConvertShape(cb));
  }

  /**
   * Asynchronously converts the output value of the shape.
   *
   * If you don't want to change the base type, consider using {@link Shape.alterAsync}.
   *
   * @param cb The callback that converts the input value asynchronously. The returned promise can be rejected with a
   * {@link ValidationError} to notify that the conversion cannot be successfully completed.
   * @returns The shape that converts the output.
   * @template TConvertedValue The value returned from the callback that converts the output value of this shape.
   * @see {@link Shape.convert}
   * @see {@link Shape.alterAsync}
   */
  convertAsync<TConvertedValue>(
    /**
     * @param value The shape output value.
     * @param options Parsing options.
     */
    cb: (value: TOutputValue, options: ParseOptions) => PromiseLike<TConvertedValue>
  ): Shape<TInputValue, TConvertedValue> {
    return new ConvertPipeShape(this, new ConvertShape(cb, true));
  }

  /**
   * Pipes the output of this shape to the input of another shape.
   *
   * @param shape The shape that validates the output if this shape.
   * @template TOutputShape The output value.
   */
  to<TOutputShape extends AnyShape>(shape: TOutputShape): PipeShape<this, TOutputShape> {
    return new PipeShape(this, shape);
  }

  /**
   * Replaces an input value with an output value.
   *
   * @param inputValue The input value to replace.
   * @param outputValue The output value that is returned if an `inputValue` is received.
   * @template TReplacedValue The input value to replace.
   * @template TReplacementValue The output value that is used as the replacement for an input value.
   */
  replace<TReplacedValue extends Any, TReplacementValue extends Any>(
    inputValue: TReplacedValue,
    outputValue: TReplacementValue
  ): ReplaceShape<this, TReplacedValue, TReplacementValue> {
    return new ReplaceShape(this, inputValue, outputValue);
  }

  /**
   * Allows an input value, so it is passed directly to the output.
   *
   * @param value The allowed value.
   * @template TAllowedValue The allowed value.
   */
  allow<TAllowedValue extends Any>(value: TAllowedValue): AllowShape<this, TAllowedValue> {
    return this.replace(value, value);
  }

  /**
   * Excludes value from both input and output.
   *
   * @param value The excluded value.
   * @param options The issue options or the issue message.
   * @template TDeniedValue The denied value.
   */
  deny<TDeniedValue extends TInputValue | TOutputValue>(
    value: TDeniedValue,
    options?: IssueOptions | Message
  ): DenyShape<this, TDeniedValue> {
    return new DenyShape(this, value, options);
  }

  /**
   * Replaces `undefined` input value with an `undefined` output value.
   */
  optional(): AllowShape<this, undefined>;

  /**
   * Replaces `undefined` input value with a default output value.
   *
   * @param defaultValue The value that should be used if an input value is `undefined`.
   * @template TDefaultValue The value that is used as the replacement for `undefined`.
   */
  optional<TDefaultValue extends Any>(defaultValue: TDefaultValue): ReplaceShape<this, undefined, TDefaultValue>;

  optional(defaultValue?: any) {
    return this.replace(undefined, defaultValue);
  }

  /**
   * Replaces `null` input value with an `null` output value.
   */
  nullable(): AllowShape<this, null>;

  /**
   * Replaces `null` input value with a default output value.
   *
   * @param defaultValue The value that should be used if an input value is `null`.
   * @template TDefaultValue The value that is used as the replacement for `null`.
   */
  nullable<TDefaultValue extends Any>(defaultValue: TDefaultValue): ReplaceShape<this, null, TDefaultValue>;

  nullable(defaultValue?: any) {
    return this.replace(null, arguments.length === 0 ? null : defaultValue);
  }

  /**
   * Passes `null` and `undefined` input values directly to the output without parsing.
   */
  nullish(): AllowShape<AllowShape<this, null>, undefined>;

  /**
   * Replaces `null` and `undefined` input value with a default output value.
   *
   * @param defaultValue The value that should be used if an input value is `undefined` or `null`.
   * @template TDefaultValue The value that is used as the replacement for `undefined` and `null`.
   */
  nullish<TDefaultValue extends Any>(
    defaultValue: TDefaultValue
  ): ReplaceShape<ReplaceShape<this, null, TDefaultValue>, undefined, TDefaultValue>;

  nullish(defaultValue?: any) {
    return this.nullable(arguments.length === 0 ? null : defaultValue).replace(undefined, defaultValue);
  }

  /**
   * Prevents an input and output from being `undefined`.
   *
   * @param options The issue options or the issue message.
   */
  nonOptional(options?: IssueOptions | Message): DenyShape<this, undefined> {
    return new DenyShape(this, undefined, options);
  }

  /**
   * Returns `undefined` if parsing fails.
   */
  catch(): CatchShape<this, undefined>;

  /**
   * Returns the fallback value if parsing fails.
   *
   * @param fallback The value or a callback that returns a value that is returned if parsing has failed. A callback
   * receives an input value, an array of raised issues, and {@link ParseOptions parsing options}.
   * @template TFallbackValue The fallback value.
   */
  catch<TFallbackValue extends Any>(
    fallback: TFallbackValue | ((input: any, issues: Issue[], options: ParseOptions) => TFallbackValue)
  ): CatchShape<this, TFallbackValue>;

  catch(fallback?: unknown): Shape {
    return new CatchShape(this, fallback);
  }

  /**
   * Checks that the input doesn't match the shape.
   *
   * @param shape The shape to which the output must not conform.
   * @param options The issue options or the issue message.
   * @template TExcludedShape The shape to which the output must not conform.
   */
  exclude<TExcludedShape extends AnyShape>(
    shape: TExcludedShape,
    options?: IssueOptions | Message
  ): ExcludeShape<this, TExcludedShape> {
    return new ExcludeShape(this, shape, options);
  }

  /**
   * Checks that the input doesn't match the shape.
   *
   * This method works exactly as {@link Shape.exclude} at runtime, but it doesn't perform the exclusion on the type
   * level.
   *
   * @param shape The shape to which the output must not conform.
   * @param options The issue options or the issue message.
   * @template TExcludedShape The shape to which the output must not conform.
   */
  not<TExcludedShape extends AnyShape>(
    shape: TExcludedShape,
    options?: IssueOptions | Message
  ): NotShape<this, TExcludedShape> {
    return this.exclude(shape, options);
  }

  /**
   * Must return `true` if the shape must be used in async context only, otherwise the shape can be used in both sync
   * and async contexts. Override this method to implement a custom shape.
   *
   * @see [Advanced shapes](https://megastack.dev/doubter#advanced-shapes)
   */
  protected _isAsync(): boolean {
    return false;
  }

  /**
   * Returns input types and literal values that this shape can accept as an input.
   *
   * @see [Advanced shapes](https://megastack.dev/doubter#advanced-shapes)
   */
  protected _getInputs(): readonly unknown[] {
    return unknownInputs;
  }

  /**
   * Returns `true` if {@link Shape.inputs} are literal values that are always valid, and are returned as is.
   *
   * @internal
   */
  protected _isLiteral(): boolean {
    return false;
  }

  /**
   * Clones the shape.
   *
   * @see [Advanced shapes](https://megastack.dev/doubter#advanced-shapes)
   */
  protected _clone(): this {
    return Object.assign(Object.create(Object.getPrototypeOf(this)), this);
  }

  /**
   * Returns the clone of the shape that applies the operation after existing ones.
   */
  private _addOperation(operation: Operation): this {
    const shape = this._clone();
    shape.operations = this.operations.concat(operation);
    shape._applyOperations = Shape.prototype._applyOperations;
    return shape;
  }

  /**
   * Synchronously parses the input.
   *
   * @param input The shape input to parse.
   * @param options Parsing options.
   * @param _nonce The globally unique number that identifies the parsing process.
   * @returns `null` if input matches the output, {@link Ok} that wraps the output, or an array of captured issues.
   * @see [Advanced shapes](https://megastack.dev/doubter#advanced-shapes)
   */
  protected _apply(input: unknown, options: ParseOptions, _nonce: number): Result<TOutputValue> {
    return this._applyOperations(input, input, options, null) as Result;
  }

  /**
   * Asynchronously parses the input.
   *
   * @param input The shape input to parse.
   * @param options Parsing options.
   * @param nonce The globally unique number that identifies the parsing process.
   * @returns `null` if input matches the output, {@link Ok} that wraps the output, or an array of captured issues.
   * @see [Advanced shapes](https://megastack.dev/doubter#advanced-shapes)
   */
  protected async _applyAsync(input: unknown, options: ParseOptions, nonce: number): Promise<Result<TOutputValue>> {
    return this._apply(input, options, nonce);
  }

  /**
   * Applies {@link Shape.operations} to the shape output value.
   *
   * This method may return a promise if there are async {@link Shape.operations}. So it's only safe to call it _as the
   * last statement_ in {@link Shape._apply}, unless the shape also overrides {@link Shape._applyAsync} and doesn't call
   * {@link Shape._apply} from there.
   */
  protected _applyOperations(
    input: unknown,
    output: unknown,
    options: ParseOptions,
    issues: Issue[] | null
  ): Result | Promise<Result> {
    // Operations are composed only once, during the first call
    this._applyOperations = composeOperations(this.operations);

    return this._applyOperations(input, output, options, issues);
  }
}

export interface Shape<TInputValue, TOutputValue> {
  /**
   * The array of unique input types and values that are accepted by the shape.
   */
  readonly inputs: readonly unknown[];

  /**
   * `true` if the shape allows only {@link Shape.parseAsync} and throws an error if {@link Shape.parse} is called, or
   * `false` if the shape can be used in both sync and async contexts.
   */
  readonly isAsync: boolean;

  /**
   * Synchronously parses the value and returns {@link Ok} or {@link Err} object that wraps the result.
   *
   * @param input The value to parse.
   * @param options Parsing options.
   * @returns The {@link Ok} instance if parsing has succeeded or {@link Err} if parsing has failed.
   * @throws {@link !Error} if the shape doesn't support the sync parsing, see {@link Shape.isAsync}.
   */
  try(input: unknown, options?: ParseOptions): Ok<TOutputValue> | Err;

  /**
   * Asynchronously parses the value and returns {@link Ok} or {@link Err} object that wraps the result.
   *
   * @param input The value to parse.
   * @param options Parsing options.
   * @returns The {@link Ok} instance if parsing has succeeded or {@link Err} if parsing has failed.
   */
  tryAsync(input: unknown, options?: ParseOptions): Promise<Ok<TOutputValue> | Err>;

  /**
   * Synchronously parses the value.
   *
   * @param input The value to parse.
   * @param options Parsing options.
   * @returns The value that conforms the output type of the shape.
   * @throws {@link !Error} if the shape doesn't support the sync parsing, see {@link Shape.isAsync}.
   * @throws {@link ValidationError} if any issues occur during parsing.
   */
  parse(input: unknown, options?: ParseOptions): TOutputValue;

  /**
   * Asynchronously parses the value.
   *
   * @param input The value to parse.
   * @param options Parsing options.
   * @returns The promise that resolves with the value that conforms the output type of the shape, or rejects with a
   * {@link ValidationError} if any issues occur during parsing.
   */
  parseAsync(input: unknown, options?: ParseOptions): Promisify<TOutputValue>;

  /**
   * Synchronously parses the value and returns `undefined` if parsing fails.
   *
   * @param input The value to parse.
   * @returns The value that conforms the output type of the shape.
   * @throws {@link !Error} if the shape doesn't support the sync parsing, see {@link Shape.isAsync}.
   */
  parseOrDefault(input: unknown): TOutputValue | undefined;

  /**
   * Synchronously parses the value and returns the default value if parsing fails.
   *
   * @param input The value to parse.
   * @param defaultValue The default value that is returned if parsing fails.
   * @param options Parsing options.
   * @template TDefaultValue The default value that is returned if parsing fails.
   * @returns The value that conforms the output type of the shape.
   * @throws {@link !Error} if the shape doesn't support the sync parsing, see {@link Shape.isAsync}.
   */
  parseOrDefault<TDefaultValue>(
    input: unknown,
    defaultValue: TDefaultValue,
    options?: ParseOptions
  ): TOutputValue | TDefaultValue;

  /**
   * Asynchronously parses the value and returns `undefined` value if parsing fails.
   *
   * @param input The value to parse.
   * @returns The value that conforms the output type of the shape.
   */
  parseOrDefaultAsync(input: unknown): Promisify<TOutputValue | undefined>;

  /**
   * Asynchronously parses the value and returns the default value if parsing fails.
   *
   * @param input The value to parse.
   * @param defaultValue The default value that is returned if parsing fails.
   * @param options Parsing options.
   * @template TDefaultValue The default value that is returned if parsing fails.
   * @returns The value that conforms the output type of the shape.
   */
  parseOrDefaultAsync<TDefaultValue>(
    input: unknown,
    defaultValue: TDefaultValue,
    options?: ParseOptions
  ): Promisify<TOutputValue | TDefaultValue>;
}

/**
 * Creates a descriptor of the shape property that is resolved on the first access.
 *
 * Shapes can be cyclic, so `initialValue` is used for shapes that are still being resolved. Values of nested shapes that
 * depend on it may be incomplete, so only the value of the shape from which the resolution has started is cached.
 *
 * @param key The property key.
 * @param initialValue The property value of a shape that is being resolved.
 * @param resolver Returns the property value.
 */
function createCyclicProperty<T>(key: string, initialValue: T, resolver: (shape: Shape) => T): PropertyDescriptor {
  const valueMap = new Map<Shape, T>();

  return {
    configurable: true,

    get(this: Shape): T {
      if (valueMap.has(this)) {
        return valueMap.get(this)!;
      }

      const isOutermost = valueMap.size === 0;

      valueMap.set(this, initialValue);

      try {
        const value = resolver(this);

        valueMap.set(this, value);

        return isOutermost ? defineReadonlyProperty(this, key, value) : value;
      } finally {
        if (isOutermost) {
          valueMap.clear();
        }
      }
    },
  };
}

// Define getters separately for cleaner generated docs and overloaded signatures
Object.defineProperties(Shape.prototype, {
  inputs: createCyclicProperty<readonly unknown[]>('inputs', [], shape =>
    Object.freeze(unionTypes(shape['_getInputs']()))
  ),

  isAsync: createCyclicProperty<boolean>(
    'isAsync',
    false,
    shape => shape['_isAsync']() || shape.operations.some(operation => operation.isAsync)
  ),

  try: {
    configurable: true,

    get(this: Shape) {
      if (this.isAsync) {
        return defineReadonlyProperty<Shape['try']>(this, 'try', throwSyncUnsupported);
      }

      return defineReadonlyProperty<Shape['try']>(this, 'try', (input, options = defaultParseOptions) => {
        const result = this._apply(input, options, nextNonce());

        if (result === null) {
          return ok(input);
        }
        if (isArray(result)) {
          return { ok: false, issues: result };
        }
        return result;
      });
    },
  },

  tryAsync: {
    configurable: true,

    get(this: Shape) {
      return defineReadonlyProperty<Shape['tryAsync']>(this, 'tryAsync', (input, options = defaultParseOptions) => {
        return this._applyAsync(input, options, nextNonce()).then(result => {
          if (result === null) {
            return ok(input);
          }
          if (isArray(result)) {
            return { ok: false, issues: result };
          }
          return result;
        });
      });
    },
  },

  parse: {
    configurable: true,

    get(this: Shape) {
      if (this.isAsync) {
        return defineReadonlyProperty<Shape['parse']>(this, 'parse', throwSyncUnsupported);
      }

      return defineReadonlyProperty<Shape['parse']>(this, 'parse', (input, options = defaultParseOptions) => {
        const result = this._apply(input, options, nextNonce());

        if (result === null) {
          return input;
        }
        if (isArray(result)) {
          throw new ValidationError(result);
        }
        return result.value;
      });
    },
  },

  parseAsync: {
    configurable: true,

    get(this: Shape) {
      return defineReadonlyProperty<Shape['parseAsync']>(this, 'parseAsync', (input, options = defaultParseOptions) => {
        return this._applyAsync(input, options, nextNonce()).then(result => {
          if (result === null) {
            return input;
          }
          if (isArray(result)) {
            throw new ValidationError(result);
          }
          return result.value;
        });
      });
    },
  },

  parseOrDefault: {
    configurable: true,

    get(this: Shape) {
      if (this.isAsync) {
        return defineReadonlyProperty(this, 'parseOrDefault', throwSyncUnsupported);
      }

      return defineReadonlyProperty(
        this,
        'parseOrDefault',
        (input: unknown, defaultValue?: unknown, options = singleIssueParseOptions) => {
          const result = this._apply(input, options, nextNonce());

          if (result === null) {
            return input;
          }
          if (isArray(result)) {
            return defaultValue;
          }
          return result.value;
        }
      );
    },
  },

  parseOrDefaultAsync: {
    configurable: true,

    get(this: Shape) {
      return defineReadonlyProperty(
        this,
        'parseOrDefaultAsync',
        (input: unknown, defaultValue?: unknown, options = singleIssueParseOptions) => {
          return this._applyAsync(input, options, nextNonce()).then(result => {
            if (result === null) {
              return input;
            }
            if (isArray(result)) {
              return defaultValue;
            }
            return result.value;
          });
        }
      );
    },
  },
});

/**
 * The shape that applies a converter to the input.
 *
 * @template TConvertedValue The output value of the callback that converts the input value.
 * @group Shapes
 */
export class ConvertShape<out TConvertedValue> extends Shape<any, TConvertedValue> {
  /**
   * The converter that is applied to the shape output value.
   *
   * @param value The input value.
   * @param options Parsing options.
   */
  readonly converter: (value: any, options: ParseOptions) => PromiseLike<TConvertedValue> | TConvertedValue;

  /**
   * Creates the new {@link ConvertShape} instance.
   *
   * @param converter The callback that converts the input value. Converters can throw or reject with a
   * {@link ValidationError} to notify that the conversion cannot be successfully completed.
   * @param isAsync If `true` then the convert shape waits for the promise returned from the callback to be fulfilled.
   * Otherwise, the value that is synchronously returned from the callback is used as an output.
   * @template TConvertedValue The output value of the callback that converts the input value.
   */
  constructor(
    converter: (value: any, options: ParseOptions) => PromiseLike<TConvertedValue> | TConvertedValue,
    isAsync = false
  ) {
    super();

    this.converter = converter;

    if (isAsync) {
      this._isAsync = () => true;
    }
  }

  protected _apply(input: unknown, options: ParseOptions, _nonce: number): Result<TConvertedValue> {
    let output;
    try {
      output = this.converter(input, options) as TConvertedValue;
    } catch (error) {
      return captureIssues(error);
    }

    return this._applyOperations(input, output, options, null) as Result;
  }

  protected async _applyAsync(input: unknown, options: ParseOptions, nonce: number): Promise<Result<TConvertedValue>> {
    if (!this._isAsync()) {
      // Only operations are async
      return this._apply(input, options, nonce);
    }

    let output;
    try {
      output = await this.converter(input, options);
    } catch (error) {
      return captureIssues(error);
    }

    return this._applyOperations(input, output, options, null);
  }
}

/**
 * The shape that parses the output of the input shape with the output shape.
 *
 * @template TInputShape The input shape.
 * @template TOutputShape The output shape.
 * @group Shapes
 */
export class PipeShape<out TInputShape extends AnyShape, out TOutputShape extends AnyShape>
  extends Shape<InferInput<TInputShape>, InferOutput<TOutputShape>>
  implements DeepPartialProtocol<PipeShape<DeepPartialShape<TInputShape>, DeepPartialShape<TOutputShape>>>
{
  /**
   * The input shape.
   */
  readonly inputShape: TInputShape;

  /**
   * The output shape.
   */
  readonly outputShape: TOutputShape;

  /**
   * Creates the new {@link PipeShape} instance.
   *
   * @param inputShape The shape that parses the input value.
   * @param outputShape The shape that parses the output of `inputShape`.
   * @template TInputShape The input shape.
   * @template TOutputShape The output shape.
   */
  constructor(inputShape: TInputShape, outputShape: TOutputShape) {
    super();

    this.inputShape = inputShape;
    this.outputShape = outputShape;
  }

  at(key: unknown): AnyShape | null {
    return this.inputShape.at(key);
  }

  deepPartial(): PipeShape<DeepPartialShape<TInputShape>, DeepPartialShape<TOutputShape>> {
    return new PipeShape(toDeepPartialShape(this.inputShape), toDeepPartialShape(this.outputShape));
  }

  protected _isAsync(): boolean {
    return this.inputShape.isAsync || this.outputShape.isAsync;
  }

  protected _getInputs(): readonly unknown[] {
    return this.inputShape.inputs;
  }

  protected _apply(input: unknown, options: ParseOptions, nonce: number): Result<InferOutput<TOutputShape>> {
    let output = input;
    let result: Result = this.inputShape['_apply'](input, options, nonce);

    if (result !== null) {
      if (isArray(result)) {
        return result;
      }

      output = result.value;
    }

    result = this.outputShape['_apply'](output, options, nonce);

    if (result !== null) {
      if (isArray(result)) {
        return result;
      }

      output = result.value;
    }

    return this._applyOperations(input, output, options, null) as Result;
  }

  protected async _applyAsync(
    input: unknown,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<InferOutput<TOutputShape>>> {
    if (!this._isAsync()) {
      // Only operations are async
      return this._apply(input, options, nonce);
    }

    const { inputShape, outputShape } = this;

    let output = input;
    let result: Result = inputShape.isAsync
      ? await inputShape['_applyAsync'](input, options, nonce)
      : inputShape['_apply'](input, options, nonce);

    if (result !== null) {
      if (isArray(result)) {
        return result;
      }

      output = result.value;
    }

    result = outputShape.isAsync
      ? await outputShape['_applyAsync'](output, options, nonce)
      : outputShape['_apply'](output, options, nonce);

    if (result !== null) {
      if (isArray(result)) {
        return result;
      }

      output = result.value;
    }

    return this._applyOperations(input, output, options, null);
  }
}

/**
 * The pipe to a converter that {@link Shape.convert} and {@link Shape.convertAsync} return.
 *
 * It isn't converted to a deep partial alternative, since the converter expects the output of the unchanged shape.
 */
class ConvertPipeShape extends PipeShape<AnyShape, AnyShape> {
  deepPartial(): this {
    return this;
  }
}

/**
 * The shape that replaces an input value with an output value.
 *
 * @template TBaseShape The shape that parses the input without the replaced value.
 * @template TInputValue The input value to replace.
 * @template TOutputValue The output value that is used as the replacement for an input value.
 * @group Shapes
 */
export class ReplaceShape<out TBaseShape extends AnyShape, out TInputValue, out TOutputValue>
  extends Shape<
    InferInput<TBaseShape> | TInputValue,
    ExcludeLiteral<InferOutput<TBaseShape>, TInputValue> | TOutputValue
  >
  implements DeepPartialProtocol<ReplaceShape<DeepPartialShape<TBaseShape>, TInputValue, TOutputValue>>
{
  /**
   * The shape that parses the input without the replaced value.
   */
  readonly baseShape: TBaseShape;

  /**
   * The input value to replace.
   */
  readonly inputValue: TInputValue;

  /**
   * The output value that is returned if an {@link ReplaceShape.inputValue} is received.
   */
  readonly outputValue: TOutputValue;

  private _result: Result<TOutputValue>;

  /**
   * Creates the new {@link ReplaceShape} instance.
   *
   * @param baseShape The shape that parses the input without the replaced value.
   * @param inputValue The input value to replace.
   * @param outputValue The output value that is returned if an `inputValue` is received.
   * @template TBaseShape The shape that parses the input without the replaced value.
   * @template TInputValue The input value to replace.
   * @template TOutputValue The output value that is used as the replacement for an input value.
   */
  constructor(baseShape: TBaseShape, inputValue: TInputValue, outputValue: TOutputValue) {
    super();

    this.baseShape = baseShape;
    this.inputValue = inputValue;
    this.outputValue = outputValue;

    this._result = isEqual(inputValue, outputValue) ? null : ok(outputValue);
  }

  at(key: unknown): AnyShape | null {
    return this.baseShape.at(key);
  }

  deepPartial(): ReplaceShape<DeepPartialShape<TBaseShape>, TInputValue, TOutputValue> {
    return new ReplaceShape(toDeepPartialShape(this.baseShape), this.inputValue, this.outputValue);
  }

  protected _isAsync(): boolean {
    return this.baseShape.isAsync;
  }

  protected _getInputs(): readonly unknown[] {
    return [...this.baseShape.inputs, this.inputValue];
  }

  protected _apply(
    input: unknown,
    options: ParseOptions,
    nonce: number
  ): Result<ExcludeLiteral<InferOutput<TBaseShape>, TInputValue> | TOutputValue> {
    const result = isEqual(input, this.inputValue) ? this._result : this.baseShape['_apply'](input, options, nonce);

    if (result !== null && isArray(result)) {
      return result;
    }

    return this._applyOperations(input, result === null ? input : result.value, options, null) as Result;
  }

  protected _applyAsync(
    input: unknown,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<ExcludeLiteral<InferOutput<TBaseShape>, TInputValue> | TOutputValue>> {
    if (!this._isAsync() || isEqual(input, this.inputValue)) {
      // Only operations are async, or the base shape isn't applied
      return super._applyAsync(input, options, nonce);
    }

    return this.baseShape['_applyAsync'](input, options, nonce).then(result => {
      if (isArray(result)) {
        return result;
      }

      return this._applyOperations(input, result === null ? input : result.value, options, null);
    });
  }
}

/**
 * The shape that prevents both input and output from being equal to a denied value.
 *
 * @template TBaseShape The shape that parses the input without the denied value.
 * @template TDeniedValue The denied value.
 * @group Shapes
 */
export class DenyShape<out TBaseShape extends AnyShape, in out TDeniedValue>
  extends Shape<
    ExcludeLiteral<InferInput<TBaseShape>, TDeniedValue>,
    ExcludeLiteral<InferOutput<TBaseShape>, TDeniedValue>
  >
  implements DeepPartialProtocol<DenyShape<DeepPartialShape<TBaseShape>, TDeniedValue>>
{
  /**
   * The shape that parses the input without the denied value.
   */
  readonly baseShape: TBaseShape;

  /**
   * The denied value.
   */
  readonly deniedValue: TDeniedValue;

  /**
   * The issue options or the issue message.
   */
  protected _issueOptions;

  /**
   * Creates the new {@link DenyShape} instance.
   *
   * @param baseShape The shape that parses the input without the denied value.
   * @param deniedValue The denied value.
   * @param options The issue options or the issue message.
   * @template TBaseShape The shape that parses the input without the denied value.
   * @template TDeniedValue The denied value.
   */
  constructor(baseShape: TBaseShape, deniedValue: TDeniedValue, options?: IssueOptions | Message) {
    super();

    this.baseShape = baseShape;
    this.deniedValue = deniedValue;

    this._issueOptions = options;
  }

  at(key: unknown): AnyShape | null {
    return this.baseShape.at(key);
  }

  deepPartial(): DenyShape<DeepPartialShape<TBaseShape>, TDeniedValue> {
    return new DenyShape(toDeepPartialShape(this.baseShape), this.deniedValue, this._issueOptions);
  }

  /**
   * The default issue message.
   */
  private get _defaultMessage(): Message {
    return defineReadonlyProperty(
      this,
      '_defaultMessage',
      cacheMessage(MESSAGE_ANY_DENY, isObjectLike(this.deniedValue))
    );
  }

  protected _isAsync(): boolean {
    return this.baseShape.isAsync;
  }

  protected _getInputs(): readonly unknown[] {
    return this.baseShape.inputs.filter(input => !isEqual(this.deniedValue, input));
  }

  protected _apply(
    input: unknown,
    options: ParseOptions,
    nonce: number
  ): Result<ExcludeLiteral<InferOutput<TBaseShape>, TDeniedValue>> {
    const result = isEqual(input, this.deniedValue) ? null : this.baseShape['_apply'](input, options, nonce);

    return this._applyDeny(input, result, options) as Result;
  }

  protected async _applyAsync(
    input: unknown,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<ExcludeLiteral<InferOutput<TBaseShape>, TDeniedValue>>> {
    if (!this._isAsync()) {
      // Only operations are async
      return this._apply(input, options, nonce);
    }

    const result = isEqual(input, this.deniedValue) ? null : await this.baseShape['_applyAsync'](input, options, nonce);

    return this._applyDeny(input, result, options);
  }

  /**
   * Checks that the output isn't denied and applies operations.
   */
  private _applyDeny(input: unknown, result: Result, options: ParseOptions): Result | Promise<Result> {
    if (result !== null && isArray(result)) {
      return result;
    }

    const { deniedValue } = this;
    const output = result === null ? input : result.value;

    if (isEqual(output, deniedValue)) {
      return [createIssue(CODE_ANY_DENY, input, this._defaultMessage, deniedValue, options, this._issueOptions)];
    }

    return this._applyOperations(input, output, options, null);
  }
}

/**
 * The shape that returns the fallback value if parsing fails.
 *
 * @template TBaseShape The shape that parses the input.
 * @template TFallbackValue The fallback value.
 * @group Shapes
 */
export class CatchShape<out TBaseShape extends AnyShape, out TFallbackValue>
  extends Shape<InferInput<TBaseShape>, InferOutput<TBaseShape> | TFallbackValue>
  implements DeepPartialProtocol<CatchShape<DeepPartialShape<TBaseShape>, TFallbackValue>>
{
  /**
   * The shape that parses the input.
   */
  readonly baseShape: TBaseShape;

  /**
   * The value or a callback that returns a value that is returned if parsing has failed.
   *
   *  A callback receives an input value, an array of raised issues, and {@link ParseOptions parsing options}.
   */
  readonly fallback: TFallbackValue | ((input: any, issues: Issue[], options: ParseOptions) => TFallbackValue);

  /**
   * Creates the new {@link CatchShape} instance.
   *
   * @param baseShape The shape that parses the input.
   * @param fallback The value or a callback that returns a value that is returned if parsing has failed.
   * @template TBaseShape The shape that parses the input.
   * @template TFallbackValue The fallback value.
   */
  constructor(
    baseShape: TBaseShape,
    fallback: TFallbackValue | ((input: any, issues: Issue[], options: ParseOptions) => TFallbackValue)
  ) {
    super();

    this.baseShape = baseShape;
    this.fallback = fallback;
  }

  at(key: unknown): AnyShape | null {
    return this.baseShape.at(key);
  }

  deepPartial(): CatchShape<DeepPartialShape<TBaseShape>, TFallbackValue> {
    return new CatchShape(toDeepPartialShape(this.baseShape), this.fallback);
  }

  protected _isAsync(): boolean {
    return this.baseShape.isAsync;
  }

  protected _getInputs(): readonly unknown[] {
    return this.baseShape.inputs;
  }

  protected _apply(
    input: unknown,
    options: ParseOptions,
    nonce: number
  ): Result<InferOutput<TBaseShape> | TFallbackValue> {
    let baseOptions = options;

    if (options === defaultParseOptions && typeof this.fallback !== 'function') {
      // Only a callback receives issues, otherwise one issue is enough
      baseOptions = singleIssueParseOptions;
    }

    return this._applyFallback(input, this.baseShape['_apply'](input, baseOptions, nonce), options) as Result;
  }

  protected _applyAsync(
    input: unknown,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<InferOutput<TBaseShape> | TFallbackValue>> {
    if (!this._isAsync()) {
      // Only operations are async
      return super._applyAsync(input, options, nonce);
    }

    let baseOptions = options;

    if (options === defaultParseOptions && typeof this.fallback !== 'function') {
      baseOptions = singleIssueParseOptions;
    }

    return this.baseShape['_applyAsync'](input, baseOptions, nonce).then(result =>
      this._applyFallback(input, result, options)
    );
  }

  /**
   * Replaces issues with the fallback value and applies operations.
   */
  private _applyFallback(input: unknown, result: Result, options: ParseOptions): Result | Promise<Result> {
    const { fallback } = this;

    if (!isArray(result)) {
      return this._applyOperations(input, result === null ? input : result.value, options, null);
    }

    let output;
    try {
      output = typeof fallback === 'function' ? (fallback as Function)(input, result, options) : fallback;
    } catch (error) {
      return captureIssues(error);
    }

    return this._applyOperations(input, output, options, null);
  }
}

/**
 * Checks that the input doesn't match the shape.
 *
 * @template TBaseShape The base shape.
 * @template TExcludedShape The shape to which the output must not conform.
 * @group Shapes
 */
export class ExcludeShape<out TBaseShape extends AnyShape, in out TExcludedShape extends AnyShape>
  extends Shape<InferInput<TBaseShape>, Exclude<InferOutput<TBaseShape>, InferInput<TExcludedShape>>>
  implements DeepPartialProtocol<ExcludeShape<DeepPartialShape<TBaseShape>, TExcludedShape>>
{
  /**
   * The base shape.
   */
  readonly baseShape: TBaseShape;

  /**
   * The shape to which the output must not conform.
   */
  readonly excludedShape: TExcludedShape;

  /**
   * The issue options or the issue message.
   */
  protected _issueOptions;

  /**
   * Creates the new {@link ExcludeShape} instance.
   *
   * @param baseShape The shape that parses the input.
   * @param excludedShape The shape to which the output must not conform.
   * @param options The issue options or the issue message.
   * @template TBaseShape The base shape.
   * @template TExcludedShape The shape to which the output must not conform.
   */
  constructor(baseShape: TBaseShape, excludedShape: TExcludedShape, options?: IssueOptions | Message) {
    super();

    this.baseShape = baseShape;
    this.excludedShape = excludedShape;

    this._issueOptions = options;
  }

  at(key: unknown): AnyShape | null {
    return this.baseShape.at(key);
  }

  deepPartial(): ExcludeShape<DeepPartialShape<TBaseShape>, TExcludedShape> {
    return new ExcludeShape(toDeepPartialShape(this.baseShape), this.excludedShape, this._issueOptions);
  }

  protected _isAsync(): boolean {
    return this.baseShape.isAsync || this.excludedShape.isAsync;
  }

  protected _getInputs(): readonly unknown[] {
    const { baseShape, excludedShape } = this;

    if (!baseShape['_isLiteral']() || !excludedShape['_isLiteral']()) {
      // The excluded shape may reject its inputs, and the output of the base shape may differ from the input
      return baseShape.inputs;
    }

    return baseShape.inputs.filter(input => !excludedShape.inputs.includes(input));
  }

  protected _isLiteral(): boolean {
    return this.operations.length === 0 && this.baseShape['_isLiteral']() && this.excludedShape['_isLiteral']();
  }

  protected _apply(
    input: unknown,
    options: ParseOptions,
    nonce: number
  ): Result<Exclude<InferOutput<TBaseShape>, InferInput<TExcludedShape>>> {
    const { baseShape, excludedShape } = this;

    const result = baseShape['_apply'](input, options, nonce);

    if (result !== null && isArray(result)) {
      return result;
    }

    const output = result === null ? input : result.value;

    // Issues of the excluded shape aren't used, so one is enough
    const excludedOptions = options === defaultParseOptions ? singleIssueParseOptions : options;

    if (!isArray(excludedShape['_apply'](output, excludedOptions, nonce))) {
      return [createIssue(CODE_ANY_EXCLUDE, input, MESSAGE_ANY_EXCLUDE, excludedShape, options, this._issueOptions)];
    }

    return this._applyOperations(input, output, options, null) as Result;
  }

  protected async _applyAsync(
    input: unknown,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<Exclude<InferOutput<TBaseShape>, InferInput<TExcludedShape>>>> {
    if (!this._isAsync()) {
      // Only operations are async
      return this._apply(input, options, nonce);
    }

    const { baseShape, excludedShape } = this;

    const result = baseShape.isAsync
      ? await baseShape['_applyAsync'](input, options, nonce)
      : baseShape['_apply'](input, options, nonce);

    if (isArray(result)) {
      return result;
    }

    const output = result === null ? input : result.value;

    const excludedOptions = options === defaultParseOptions ? singleIssueParseOptions : options;

    const excludedResult = excludedShape.isAsync
      ? await excludedShape['_applyAsync'](output, excludedOptions, nonce)
      : excludedShape['_apply'](output, excludedOptions, nonce);

    if (!isArray(excludedResult)) {
      return [createIssue(CODE_ANY_EXCLUDE, input, MESSAGE_ANY_EXCLUDE, excludedShape, options, this._issueOptions)];
    }

    return this._applyOperations(input, output, options, null);
  }
}
