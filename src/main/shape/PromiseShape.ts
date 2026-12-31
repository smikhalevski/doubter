import { CODE_TYPE_PROMISE, MESSAGE_TYPE_PROMISE } from '../constants.ts';
import { promiseInputs, unknownInputs } from '../internal/inputs.ts';
import { isArray } from '../internal/lang.ts';
import type { Promisify } from '../internal/shapes.ts';
import { applyShape, toDeepPartialShape } from '../internal/shapes.ts';
import { Type } from '../Type.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import type { AnyShape, DeepPartialProtocol, OptionalDeepPartialShape } from './Shape.ts';
import { Shape } from './Shape.ts';

type InferPromise<TValueShape extends AnyShape | null, TInferSide extends '$inferInput' | '$inferOutput'> = Promisify<
  TValueShape extends null | undefined ? any : TValueShape extends AnyShape ? TValueShape[TInferSide] : any
>;

type DeepPartialPromiseShape<TValueShape extends AnyShape | null> = PromiseShape<
  TValueShape extends null | undefined
    ? null
    : TValueShape extends AnyShape
      ? OptionalDeepPartialShape<TValueShape>
      : null
>;

/**
 * The shape of a {@link Promise} value.
 *
 * @template TValueShape The shape of the resolved value, or `null` if resolved value shouldn't be parsed.
 * @group Shapes
 */
export class PromiseShape<out TValueShape extends AnyShape | null>
  extends Shape<InferPromise<TValueShape, '$inferInput'>, InferPromise<TValueShape, '$inferOutput'>>
  implements DeepPartialProtocol<DeepPartialPromiseShape<TValueShape>>
{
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
   * Creates a new {@link PromiseShape} instance.
   *
   * @param valueShape The shape of the resolved value, or `null` if resolved value shouldn't be parsed.
   * @param options The issue options or the issue message.
   * @template TValueShape The shape of the resolved value.
   */
  constructor(valueShape: TValueShape, options?: IssueOptions | Message) {
    super();

    this.valueShape = valueShape;

    this._issueOptions = options;
  }

  deepPartial(): DeepPartialPromiseShape<TValueShape> {
    const valueShape = this.valueShape !== null ? toDeepPartialShape(this.valueShape).optional() : null;

    const shape = new PromiseShape<any>(valueShape, this._issueOptions);
    shape.isCoercing = this.isCoercing;
    return shape;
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
    return this.valueShape !== null;
  }

  protected _getInputs(): readonly unknown[] {
    if (!this.isCoercing) {
      return promiseInputs;
    }
    if (this.valueShape === null) {
      return unknownInputs;
    }
    return this.valueShape.inputs.concat(Type.PROMISE);
  }

  protected _apply(
    input: any,
    options: ParseOptions,
    _nonce: number
  ): Result<InferPromise<TValueShape, '$inferOutput'>> {
    if (!(input instanceof Promise) && !this.isCoercing) {
      return [createIssue(CODE_TYPE_PROMISE, input, MESSAGE_TYPE_PROMISE, undefined, options, this._issueOptions)];
    }

    return this._applyOperations(input, toPromise(input), options, null) as Result;
  }

  protected _applyAsync(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<InferPromise<TValueShape, '$inferOutput'>>> {
    const { valueShape } = this;

    if (valueShape === null || (!(input instanceof Promise) && !this.isCoercing)) {
      return super._applyAsync(input, options, nonce);
    }

    let output = toPromise(input);

    return output.then(value =>
      applyShape(valueShape, value, options, nonce, result => {
        if (isArray(result)) {
          if (options.maxIssues !== undefined && result.length >= options.maxIssues) {
            return result;
          }

          return this._applyOperations(input, output, options, result);
        }

        if (result !== null) {
          output = Promise.resolve(result.value);
        }

        return this._applyOperations(input, output, options, null);
      })
    );
  }
}

function toPromise(input: unknown): Promise<unknown> {
  return input instanceof Promise ? input : Promise.resolve(input);
}
