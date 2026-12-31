import { isArray, isPlainObject } from '../internal/lang.ts';
import { restorePrototype } from '../internal/objects.ts';
import { toDeepPartialShape } from '../internal/shapes.ts';
import type { ParseOptions, Result } from '../types.ts';
import type { AnyShape, DeepPartialProtocol, DeepPartialShape, InferInput, InferOutput } from './Shape.ts';
import { Shape } from './Shape.ts';

// prettier-ignore
type ToReadonly<T> =
  T extends Set<infer V> ? ReadonlySet<V> :
  T extends Map<infer K, infer V> ? ReadonlyMap<K, V> :
  T extends object ? Readonly<T> :
  T;

/**
 * The shape that makes the output readonly. Only freezes plain objects and arrays at runtime, other object types are
 * left intact.
 *
 * @template TBaseShape The shape that parses the input.
 * @group Shapes
 */
export class ReadonlyShape<out TBaseShape extends AnyShape>
  extends Shape<InferInput<TBaseShape>, ToReadonly<InferOutput<TBaseShape>>>
  implements DeepPartialProtocol<ReadonlyShape<DeepPartialShape<TBaseShape>>>
{
  /**
   * The shape that parses the input.
   */
  readonly baseShape: TBaseShape;

  /**
   * Creates the new {@link ReadonlyShape} instance.
   *
   * @param baseShape The shape that parses the input.
   * @template TBaseShape The shape that parses the input.
   */
  constructor(baseShape: TBaseShape) {
    super();

    this.baseShape = baseShape;
  }

  at(key: unknown): AnyShape | null {
    return this.baseShape.at(key);
  }

  deepPartial(): ReadonlyShape<DeepPartialShape<TBaseShape>> {
    return new ReadonlyShape(toDeepPartialShape(this.baseShape));
  }

  protected _isAsync(): boolean {
    return this.baseShape.isAsync;
  }

  protected _getInputs(): readonly unknown[] {
    return this.baseShape.inputs;
  }

  protected _apply(input: unknown, options: ParseOptions, nonce: number): Result<ToReadonly<InferOutput<TBaseShape>>> {
    return this._applyFreeze(input, this.baseShape['_apply'](input, options, nonce), options) as Result;
  }

  protected async _applyAsync(
    input: unknown,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<ToReadonly<InferOutput<TBaseShape>>>> {
    if (!this._isAsync()) {
      // Only operations are async
      return this._apply(input, options, nonce);
    }

    return this._applyFreeze(input, await this.baseShape['_applyAsync'](input, options, nonce), options);
  }

  /**
   * Freezes the output and applies operations.
   */
  private _applyFreeze(input: unknown, result: Result, options: ParseOptions): Result | Promise<Result> {
    if (isArray(result)) {
      return result;
    }

    const output = freezeOutput(input, result === null ? input : result.value);

    return this._applyOperations(input, output, options, null);
  }
}

/**
 * Freezes the output if it is a plain object or an array.
 */
export function freezeOutput(input: unknown, output: unknown): unknown {
  if (!isPlainObject(output) && !isArray(output)) {
    return output;
  }

  if (output === input) {
    // Don't freeze the input since it isn't owned by the shape
    output = isArray(output) ? output.slice(0) : restorePrototype(output, { ...output });
  }

  return Object.freeze(output);
}
