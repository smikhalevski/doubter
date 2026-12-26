import { CODE_TYPE_FUNCTION, ERROR_ASYNC_SIGNATURE, MESSAGE_TYPE_FUNCTION } from '../constants.ts';
import { functionInputs } from '../internal/inputs.ts';
import { isArray } from '../internal/lang.ts';
import type { Awaitable, Promisify } from '../internal/shapes.ts';
import {
  applyShape,
  copyOperations,
  defaultParseOptions,
  nextNonce,
  ok,
  unshiftIssuesPath,
} from '../internal/shapes.ts';
import { Type } from '../Type.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { ValidationError } from '../ValidationError.ts';
import type { AnyShape, InferInput, InferOutput } from './Shape.ts';
import { Shape } from './Shape.ts';

const KEY_THIS = 'this';
const KEY_ARGS = 'arguments';

export const KEY_RETURN = 'return';

// prettier-ignore
type InferOrDefault<
  TShape extends AnyShape | null,
  TInferSide extends '$inferInput' | '$inferOutput',
  TDefaultValue = any,
> = TShape extends null | undefined ? TDefaultValue : TShape extends AnyShape ? TShape[TInferSide] : TDefaultValue;

/**
 * The shape of a function.
 *
 * @template TArgsShape The shape of the array of arguments.
 * @template TReturnShape The return value shape, or `null` if unconstrained.
 * @template TThisShape The shape of `this` argument, or `null` if unconstrained.
 * @group Shapes
 */
export class FunctionShape<
  TArgsShape extends Shape<readonly any[], readonly any[]>,
  TReturnShape extends AnyShape | null,
  TThisShape extends AnyShape | null,
> extends Shape<
  (
    this: InferOrDefault<TThisShape, '$inferOutput'>,
    ...args: InferOutput<TArgsShape>
  ) => InferOrDefault<TReturnShape, '$inferInput'>,
  (
    this: InferOrDefault<TThisShape, '$inferInput'>,
    ...args: InferInput<TArgsShape>
  ) => InferOrDefault<TReturnShape, '$inferOutput'>
> {
  /**
   * The shape of the array of arguments.
   */
  readonly argsShape: TArgsShape;

  /**
   * The return value shape, or `null` if unconstrained.
   */
  readonly returnShape: TReturnShape;

  /**
   * The shape of `this` value, or `null` if unconstrained.
   */
  readonly thisShape: TThisShape;

  /**
   * `true` if input functions are wrapped during parsing to ensure runtime signature type-safety, or `false` otherwise.
   */
  isStrict = false;

  /**
   * The issue options or the issue message.
   */
  protected _options;

  /**
   * Parsing options that are used by a wrapper.
   */
  protected _parseOptions: ParseOptions | undefined;

  /**
   * Creates a new {@link FunctionShape} instance.
   *
   * @param argsShape The shape of the array of arguments.
   * @param returnShape The return value shape, or `null` if unconstrained.
   * @param thisShape The shape of `this` argument, or `null` if unconstrained.
   * @param options The issue options or the issue message.
   * @template TArgsShape The shape of the array of arguments.
   * @template TReturnShape The return value shape, or `null` if unconstrained.
   * @template TThisShape The shape of `this` argument, or `null` if unconstrained.
   */
  constructor(
    argsShape: TArgsShape,
    returnShape: TReturnShape,
    thisShape: TThisShape,
    options?: IssueOptions | Message
  ) {
    super();

    this.argsShape = argsShape;
    this.returnShape = returnShape;
    this.thisShape = thisShape;

    this._options = options;
  }

  /**
   * `true` if some shapes that describe the function signature are {@link Shape.isAsync async}, or `false` otherwise.
   *
   * Such function can be ensured only with {@link ensureAsync}. The function itself is still parsed synchronously, see
   * {@link isAsync}.
   */
  get isAsyncSignature(): boolean {
    return this.returnShape?.isAsync || this.thisShape?.isAsync || this.argsShape.isAsync;
  }

  /**
   * Constrains the function return value with the given shape.
   *
   * @param shape The return value shape, or `null` if unconstrained.
   * @returns The new function shape.
   * @template TShape The return value shape.
   */
  return<TShape extends AnyShape | null>(shape: TShape): FunctionShape<TArgsShape, TShape, TThisShape> {
    return this._derive(shape, this.thisShape);
  }

  /**
   * Constrains the type of `this` inside the function.
   *
   * @param shape The shape of `this` argument, or `null` if unconstrained.
   * @returns The new function shape.
   * @template TShape The shape of `this` argument.
   */
  this<TShape extends AnyShape | null>(shape: TShape): FunctionShape<TArgsShape, TReturnShape, TShape> {
    return this._derive(this.returnShape, shape);
  }

  /**
   * Enables input function wrapping during parsing to ensure runtime signature type-safety. Wrapper ensures that input
   * function receives arguments and `this` values that conform the {@link argsShape} and {@link thisShape} respectively,
   * and returns the value that conforms {@link returnShape}.
   *
   * @param options Options that are used by the wrapper. If omitted then default options are applied: all issues are
   * collected, no type coercion.
   * @returns The new function shape.
   */
  strict(options?: ParseOptions): this {
    const shape = this._clone();
    shape.isStrict = true;
    shape._parseOptions = options;
    return shape;
  }

  /**
   * Creates a function that ensures that `fn` receives arguments and `this` value that conform the {@link argsShape}
   * and the {@link thisShape} respectively, and _synchronously_ returns the value that conforms the {@link returnShape}.
   *
   * @param fn The underlying function.
   * @param options Parsing options. By default, options provided to the {@link strict} method are used.
   * @returns The wrapper function.
   * @template TFunction The function to which signature must be ensured.
   */
  ensure<
    TFunction extends (
      this: InferOrDefault<TThisShape, '$inferOutput'>,
      ...args: InferOutput<TArgsShape>
    ) => InferOrDefault<TReturnShape, '$inferInput'>,
  >(
    fn: TFunction,
    options?: ParseOptions
  ): (
    this: InferOrDefault<TThisShape, '$inferInput', ThisParameterType<TFunction>>,
    ...args: InferInput<TArgsShape>
  ) => InferOrDefault<TReturnShape, '$inferOutput', ReturnType<TFunction>>;

  ensure(fn: Function, options?: ParseOptions) {
    if (this.isAsyncSignature) {
      throw new Error(ERROR_ASYNC_SIGNATURE);
    }

    const { argsShape, returnShape, thisShape } = this;

    const parseOptions = options || this._parseOptions || defaultParseOptions;

    return function (this: any, ...args: any) {
      const fnValue = fn.apply(
        thisShape !== null ? parseValue(KEY_THIS, thisShape, this, parseOptions) : this,
        parseValue(KEY_ARGS, argsShape, args, parseOptions)
      );

      return returnShape !== null ? parseValue(KEY_RETURN, returnShape, fnValue, parseOptions) : fnValue;
    };
  }

  /**
   * Creates a function that ensures that `fn` receives arguments and `this` value that conform the {@link argsShape}
   * and the {@link thisShape} respectively, and _asynchronously_ returns the value that conforms the {@link returnShape}.
   *
   * Use this method if `fn` is async, or if {@link isAsyncSignature some shapes that describe the function signature}
   * are {@link Shape.isAsync async}. The {@link returnShape} is applied to the value with which the promise returned
   * from `fn` is fulfilled, unless the shape itself accepts promises.
   *
   * @param fn The underlying function.
   * @param options Parsing options. By default, options provided to the {@link strict} method are used.
   * @returns The wrapper function.
   * @template TFunction The function to which signature must be ensured.
   */
  ensureAsync<
    TFunction extends (
      this: InferOrDefault<TThisShape, '$inferOutput'>,
      ...args: InferOutput<TArgsShape>
    ) => Awaitable<InferOrDefault<TReturnShape, '$inferInput'>>,
  >(
    fn: TFunction,
    options?: ParseOptions
  ): (
    this: InferOrDefault<TThisShape, '$inferInput', ThisParameterType<TFunction>>,
    ...args: InferInput<TArgsShape>
  ) => Promisify<InferOrDefault<TReturnShape, '$inferOutput', ReturnType<TFunction>>>;

  ensureAsync(fn: Function, options?: ParseOptions) {
    const { argsShape, returnShape, thisShape } = this;

    const parseOptions = options || this._parseOptions || defaultParseOptions;

    const applyFunction = (thisValue: unknown, args: unknown) =>
      applyShape(argsShape, args, parseOptions, nextNonce(), result =>
        fn.apply(thisValue, getResultValue(KEY_ARGS, result, args))
      );

    const applyReturnShape = (value: unknown) =>
      applyShape(returnShape!, value, parseOptions, nextNonce(), result => getResultValue(KEY_RETURN, result, value));

    return function (this: any, ...args: any) {
      return new Promise(resolve => {
        let fnValue;

        if (thisShape === null) {
          fnValue = applyFunction(this, args);
        } else {
          fnValue = applyShape(thisShape, this, parseOptions, nextNonce(), result =>
            applyFunction(getResultValue(KEY_THIS, result, this), args)
          );
        }

        if (returnShape === null) {
          resolve(fnValue);
        } else if (fnValue instanceof Promise && !returnShape.inputs.includes(Type.PROMISE)) {
          // The return shape describes the value with which the promise is fulfilled
          resolve(fnValue.then(applyReturnShape));
        } else {
          resolve(applyReturnShape(fnValue));
        }
      });
    };
  }

  protected _getInputs(): readonly unknown[] {
    return functionInputs;
  }

  protected _apply(
    input: any,
    options: ParseOptions,
    _nonce: number
  ): Result<
    (
      this: InferOrDefault<TThisShape, '$inferInput'>,
      ...args: InferInput<TArgsShape>
    ) => InferOrDefault<TReturnShape, '$inferOutput'>
  > {
    if (typeof input !== 'function') {
      return [createIssue(CODE_TYPE_FUNCTION, input, MESSAGE_TYPE_FUNCTION, undefined, options, this._options)];
    }

    return this._applyStrict(input, this._applyOperations(input, input, options, null) as Result);
  }

  protected async _applyAsync(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Promise<
    Result<
      (
        this: InferOrDefault<TThisShape, '$inferInput'>,
        ...args: InferInput<TArgsShape>
      ) => InferOrDefault<TReturnShape, '$inferOutput'>
    >
  > {
    if (typeof input !== 'function') {
      return this._apply(input, options, nonce);
    }

    return this._applyStrict(input, await this._applyOperations(input, input, options, null));
  }

  /**
   * Wraps the function if the shape is {@link isStrict strict}.
   */
  private _applyStrict(input: any, result: Result): Result {
    if (isArray(result) || !this.isStrict) {
      return result;
    }

    const output = result === null ? input : result.value;

    return ok<any>(this.isAsyncSignature ? this.ensureAsync(output) : this.ensure(output));
  }

  /**
   * Returns a function shape with the same arguments and options as this shape.
   */
  private _derive<R extends AnyShape | null, T extends AnyShape | null>(returnShape: R, thisShape: T) {
    const shape = new FunctionShape(this.argsShape, returnShape, thisShape, this._options);

    shape.isStrict = this.isStrict;
    shape._parseOptions = this._parseOptions;

    return copyOperations(this, shape);
  }
}

/**
 * Returns the shape output, or throws a {@link ValidationError} with issues that have the key in their paths.
 */
export function parseValue(key: string, shape: AnyShape, input: unknown, options: ParseOptions): unknown {
  const result = shape.try(input, options);

  if (result.ok) {
    return result.value;
  }

  unshiftIssuesPath(result.issues, key);
  throw new ValidationError(result.issues);
}

function getResultValue(key: string, result: Result, input: unknown): unknown {
  if (result === null) {
    return input;
  }

  if (isArray(result)) {
    unshiftIssuesPath(result, key);
    throw new ValidationError(result);
  }

  return result.value;
}
