import { ERROR_SHAPE_EXPECTED } from '../constants.ts';
import { identity, isArray, isEqual } from '../internal/lang.ts';
import { defineReadonlyProperty } from '../internal/objects.ts';
import { captureIssues, copyOperations, ok, toDeepPartialShape } from '../internal/shapes.ts';
import type { Any, ParseOptions, Result } from '../types.ts';
import type { AnyShape, DeepPartialProtocol, DeepPartialShape, InferInput, InferOutput } from './Shape.ts';
import { Shape } from './Shape.ts';

type DeepPartialLazyShape<TProvidedShape extends AnyShape> = LazyShape<
  DeepPartialShape<TProvidedShape>,
  InferInput<DeepPartialShape<TProvidedShape>>
>;

/**
 * Lazily loads a shape using the provider callback.
 *
 * @template TProvidedShape The lazy-loaded shape.
 * @template TPointer The value returned when a cyclic reference is detected.
 * @group Shapes
 */
export class LazyShape<out TProvidedShape extends AnyShape, out TPointer>
  extends Shape<InferInput<TProvidedShape>, InferOutput<TProvidedShape> | TPointer>
  implements DeepPartialProtocol<DeepPartialLazyShape<TProvidedShape>>
{
  /**
   * The provider callback that returns the shape to which {@link LazyShape} delegates input handling.
   */
  readonly shapeProvider: () => TProvidedShape;

  /**
   * The provider callback that returns the value that is used instead of a circular reference.
   */
  readonly pointerProvider: (value: any, options: ParseOptions) => TPointer;

  /**
   * The provider that caches the returned shape.
   */
  private _cachingShapeProvider;

  /**
   * The stack of inputs that are being parsed synchronously, each input follows the nonce of its parsing process.
   * Synchronous calls are nested, so all parsing processes share the stack.
   */
  private _seenInputs: unknown[] = [];

  /**
   * The map from nonce to a stack of inputs that are being parsed asynchronously.
   */
  private _seenInputsMap = new Map<number, unknown[]>();

  /**
   * The deep partial alternative of this shape, or `null` if it wasn't requested yet.
   */
  private _deepPartialShape: LazyShape<any, any> | null = null;

  /**
   * Creates a new {@link LazyShape} instance.
   *
   * @param shapeProvider The provider callback that returns the shape to which {@link LazyShape} delegates input
   * handling. The provider is called only once.
   * @param pointerProvider The provider callback that returns the value that is used instead of a circular
   * reference.
   * @template TProvidedShape The lazy-loaded shape.
   * @template TPointer The value returned when a cyclic reference is detected.
   */
  constructor(
    shapeProvider: () => TProvidedShape,
    pointerProvider: (value: InferInput<TProvidedShape>, options: ParseOptions) => TPointer
  ) {
    super();

    this.shapeProvider = shapeProvider;
    this.pointerProvider = pointerProvider;

    let providedShape: TProvidedShape | null = null;
    let isResolving = false;

    this._cachingShapeProvider = (): TProvidedShape => {
      if (providedShape !== null) {
        return providedShape;
      }

      if (isResolving) {
        // The provider has tried to access the shape that it must provide
        throw new Error(ERROR_SHAPE_EXPECTED);
      }

      isResolving = true;

      let shape;
      try {
        shape = shapeProvider();
      } finally {
        isResolving = false;
      }

      if (!(shape instanceof Shape)) {
        throw new Error(ERROR_SHAPE_EXPECTED);
      }

      return (providedShape = shape);
    };
  }

  /**
   * The lazy-loaded shape.
   */
  get providedShape(): TProvidedShape {
    return defineReadonlyProperty(this, 'providedShape', this._cachingShapeProvider());
  }

  at(key: unknown): AnyShape | null {
    return this.providedShape.at(key);
  }

  deepPartial(): DeepPartialLazyShape<TProvidedShape> {
    const { _cachingShapeProvider } = this;

    // The same shape must be returned every time, otherwise circular references cannot be detected
    return (this._deepPartialShape ||= new LazyShape(() => toDeepPartialShape(_cachingShapeProvider()), identity));
  }

  /**
   * Replace circular references with a placeholder.
   *
   * @param pointer The value that would be used instead of circular references, or a callback that returns such a
   * value.
   * @template TPointer The value returned when a cyclic reference is detected.
   * @returns The clone of the shape.
   */
  circular<TPointer extends Any>(
    pointer: TPointer | ((value: InferInput<TProvidedShape>, options: ParseOptions) => TPointer)
  ): LazyShape<TProvidedShape, TPointer> {
    return copyOperations(
      this,
      new LazyShape(
        this._cachingShapeProvider,
        typeof pointer === 'function' ? (pointer as () => TPointer) : () => pointer
      )
    );
  }

  protected _isAsync(): boolean {
    return this.providedShape.isAsync;
  }

  protected _getInputs(): readonly unknown[] {
    return this.providedShape.inputs;
  }

  protected _clone(): this {
    const shape = super._clone();
    shape._seenInputs = [];
    shape._seenInputsMap = new Map();
    return shape;
  }

  protected _apply(
    input: unknown,
    options: ParseOptions,
    nonce: number
  ): Result<InferOutput<TProvidedShape> | TPointer> {
    const seenInputs = this._seenInputs;

    // The stack is read from its top, so it stays consistent even if an overflow of the call stack has left an entry
    // at the bottom
    for (let i = seenInputs.length - 1; i > 0; i -= 2) {
      if (seenInputs[i - 1] === nonce && isEqual(seenInputs[i], input)) {
        return this._applyPointer(input, options);
      }
    }

    seenInputs.push(nonce, input);

    let result;
    try {
      result = this.providedShape['_apply'](input, options, nonce);
    } finally {
      // The length isn't decreased, since it makes an engine release the memory of the array
      seenInputs.pop();
      seenInputs.pop();
    }

    if (result !== null && isArray(result)) {
      return result;
    }

    return this._applyOperations(input, result === null ? input : result.value, options, null) as Result;
  }

  protected async _applyAsync(
    input: unknown,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<InferOutput<TProvidedShape> | TPointer>> {
    if (!this._isAsync()) {
      // Only operations are async
      return this._apply(input, options, nonce);
    }

    const seenInputs = this._getSeenInputs(nonce);

    if (seenInputs.includes(input)) {
      return this._applyPointer(input, options);
    }

    let result;
    try {
      seenInputs.push(input);
      result = await this.providedShape['_applyAsync'](input, options, nonce);
    } finally {
      this._popSeenInput(seenInputs, nonce);
    }

    if (isArray(result)) {
      return result;
    }

    return this._applyOperations(input, result === null ? input : result.value, options, null);
  }

  private _getSeenInputs(nonce: number): unknown[] {
    let seenInputs = this._seenInputsMap.get(nonce);

    if (seenInputs === undefined) {
      seenInputs = [];
      this._seenInputsMap.set(nonce, seenInputs);
    }

    return seenInputs;
  }

  private _popSeenInput(seenInputs: unknown[], nonce: number): void {
    seenInputs.pop();

    if (seenInputs.length === 0) {
      this._seenInputsMap.delete(nonce);
    }
  }

  /**
   * Replaces the circular reference with the pointer.
   */
  private _applyPointer(input: any, options: ParseOptions): Result<TPointer> {
    let output;
    try {
      output = this.pointerProvider(input, options);
    } catch (error) {
      return captureIssues(error);
    }

    return isEqual(input, output) ? null : ok(output);
  }
}
