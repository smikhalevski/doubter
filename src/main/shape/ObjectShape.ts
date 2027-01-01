import { CODE_OBJECT_EXACT, CODE_TYPE_OBJECT, MESSAGE_OBJECT_EXACT, MESSAGE_TYPE_OBJECT } from '../constants.ts';
import type { Bitmask } from '../internal/bitmasks.ts';
import { getBit, toggleBit } from '../internal/bitmasks.ts';
import { objectInputs } from '../internal/inputs.ts';
import { isArray, isObject } from '../internal/lang.ts';
import {
  defineReadonlyProperty,
  hasOwn,
  pickKeys,
  restoreClone,
  restorePrototype,
  setProperty,
} from '../internal/objects.ts';
import {
  areAsyncShapes,
  concatIssues,
  copyOperations,
  reduceMaxIssues,
  toDeepPartialShape,
  unshiftIssuesPath,
} from '../internal/shapes.ts';
import type { Issue, IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { EnumShape } from './EnumShape.ts';
import { ReadonlyShape } from './ReadonlyShape.ts';
import type {
  AllowShape,
  AnyShape,
  DeepPartialProtocol,
  DenyShape,
  InferOutput,
  OptionalDeepPartialShape,
} from './Shape.ts';
import { Shape } from './Shape.ts';

type InferObject<
  TPropShapes extends Record<string, AnyShape>,
  TRestShape extends AnyShape | null,
  TInferSide extends '$inferInput' | '$inferOutput',
> = Prettify<
  UndefinedToOptional<{ [K in keyof TPropShapes]: TPropShapes[K][TInferSide] }> &
    (TRestShape extends null | undefined
      ? {}
      : TRestShape extends Shape
        ? { [key: string]: TRestShape[TInferSide] }
        : {})
>;

type UndefinedToOptional<T> = Partial<T> & {
  // Extract is required for disabled strictNullChecks
  [K in keyof T as undefined extends Extract<T[K], undefined> ? never : K]: T[K];
};

type Prettify<T> = { [K in keyof T]: T[K] } & {};

type Overwrite<T, U> = Prettify<Omit<T, keyof U> & U>;

/**
 * Properties that can be added to an object shape, so its operations still receive values they expect. Operations don't
 * receive the input of a property, so it can be arbitrary.
 */
type CompatiblePropShapes<TPropShapes extends Record<string, AnyShape>> = Record<string, AnyShape> & {
  [K in keyof TPropShapes]?: Shape<any, InferOutput<TPropShapes[K]>>;
};

type OptionalPropShapes<TPropShapes extends Record<string, AnyShape>> = {
  [K in keyof TPropShapes]: AllowShape<TPropShapes[K], undefined>;
};

type RequiredPropShapes<TPropShapes extends Record<string, AnyShape>> = {
  [K in keyof TPropShapes]: DenyShape<TPropShapes[K], undefined>;
};

type DeepPartialObjectShape<
  TPropShapes extends Record<string, AnyShape>,
  TRestShape extends AnyShape | null,
> = ObjectShape<
  { [K in keyof TPropShapes]: OptionalDeepPartialShape<TPropShapes[K]> },
  TRestShape extends null | undefined
    ? null
    : TRestShape extends Shape
      ? OptionalDeepPartialShape<TRestShape>
      : TRestShape
>;

/**
 * Defines how unknown object keys are handled.
 *
 * <dl>
 *   <dt>"preserved"</dt>
 *   <dd>Unknown object keys are preserved as-is or checked with {@link ObjectShape.restShape}.</dd>
 *   <dt>"stripped"</dt>
 *   <dd>If there are unknown keys, the input object is cloned without them.</dd>
 *   <dt>"exact"</dt>
 *   <dd>An issue is raised if an unknown key is met.</dd>
 * </dl>
 *
 * @see {@link ObjectShape.keysMode}
 * @group Other
 */
export type ObjectKeysMode = 'preserved' | 'stripped' | 'exact';

/**
 * The shape of an object.
 *
 * @template TPropShapes The mapping from a string object key to a corresponding value shape.
 * @template TRestShape The shape that constrains values of
 * [a string index signature](https://www.typescriptlang.org/docs/handbook/2/objects.html#index-signatures), or `null`
 * if there's no index signature.
 * @group Shapes
 */
export class ObjectShape<TPropShapes extends Record<string, AnyShape>, TRestShape extends AnyShape | null>
  extends Shape<
    InferObject<TPropShapes, TRestShape, '$inferInput'>,
    InferObject<TPropShapes, TRestShape, '$inferOutput'>
  >
  implements DeepPartialProtocol<DeepPartialObjectShape<TPropShapes, TRestShape>>
{
  /**
   * The mapping from an object key to a corresponding value shape.
   */
  readonly propShapes: TPropShapes;

  /**
   * The shape that constrains values of
   * [a string index signature](https://www.typescriptlang.org/docs/handbook/2/objects.html#index-signatures).
   *
   * @see {@link rest}
   */
  readonly restShape: TRestShape;

  /**
   * The mode of unknown keys handling.
   *
   * <dl>
   *   <dt>"preserved"</dt>
   *   <dd>Unknown object keys are preserved as-is or checked with {@link ObjectShape.restShape}.</dd>
   *   <dt>"stripped"</dt>
   *   <dd>If there are unknown keys, the input object is cloned without them.</dd>
   *   <dt>"exact"</dt>
   *   <dd>An issue is raised if an unknown key is met.</dd>
   * </dl>
   *
   * @default 'preserved'
   */
  readonly keysMode: ObjectKeysMode;

  /**
   * The array of known object keys.
   */
  readonly keys: readonly string[];

  /**
   * The array of property shapes, parallel to {@link ObjectShape.keys}.
   */
  readonly valueShapes: readonly Shape[];

  /**
   * The issue options or the issue message.
   */
  protected _issueOptions;

  /**
   * The issue options or the issue message that are used if an object has unknown properties.
   */
  protected _exactIssueOptions: IssueOptions | Message | undefined = undefined;

  /**
   * Creates a new {@link ObjectShape} instance.
   *
   * @param propShapes The mapping from an object key to a corresponding value shape.
   * @param restShape The shape that constrains values of
   * [a string index signature](https://www.typescriptlang.org/docs/handbook/2/objects.html#index-signatures). If `null`
   * then values that fall under the index signature are unconstrained.
   * @param options The issue options or the issue message.
   * @param keysMode The mode of keys handling.
   * @template TPropShapes The mapping from an object key to a corresponding value shape.
   * @template TRestShape The shape that constrains values of
   * [a string index signature](https://www.typescriptlang.org/docs/handbook/2/objects.html#index-signatures).
   */
  constructor(
    propShapes: TPropShapes,
    restShape: TRestShape,
    options?: IssueOptions | Message,
    keysMode: ObjectKeysMode = 'preserved'
  ) {
    super();

    this.propShapes = propShapes;
    this.restShape = restShape;
    this.keysMode = keysMode;

    this.keys = Object.keys(propShapes);
    this.valueShapes = Object.values(propShapes);

    this._issueOptions = options;
  }

  /**
   * The mapping from an object key to its index in {@link ObjectShape.keys}.
   */
  private get _keyIndexMap(): Map<string, number> {
    return defineReadonlyProperty(this, '_keyIndexMap', new Map(this.keys.map((key, index) => [key, index])));
  }

  /**
   * The enum shape that describes object keys.
   */
  get keyShape(): EnumShape<keyof TPropShapes> {
    return defineReadonlyProperty(this, 'keyShape', new EnumShape(this.keys));
  }

  at(key: unknown): AnyShape | null {
    return hasOwn(this.propShapes, key as string) ? this.propShapes[key as string] : this.restShape;
  }

  /**
   * Merge properties from the other object shape.
   *
   * **Note:** This method returns a shape without any operations.
   *
   * If a property with the same key already exists on this object shape then it is overwritten. The index signature of
   * this shape and its {@link keysMode} is preserved intact.
   *
   * @param shape The object shape which properties must be added to this object shape.
   * @returns The new object shape.
   * @template TShapes Properties to add.
   * @see {@link extendCompatible}
   */
  extend<TShapes extends Record<string, AnyShape>>(
    shape: ObjectShape<TShapes, any>
  ): ObjectShape<Overwrite<TPropShapes, TShapes>, TRestShape>;

  /**
   * Add properties to an object shape.
   *
   * **Note:** This method returns a shape without any operations.
   *
   * If a property with the same key already exists on this object shape then it is overwritten. The index signature of
   * this shape and its {@link keysMode} is preserved intact.
   *
   * @param shapes The properties to add.
   * @returns The new object shape.
   * @template TShapes The shapes of properties to add.
   * @see {@link extendCompatible}
   */
  extend<TShapes extends Record<string, AnyShape>>(
    shapes: TShapes
  ): ObjectShape<Overwrite<TPropShapes, TShapes>, TRestShape>;

  extend(shape: ObjectShape<any, any> | Record<string, any>) {
    const propShapes = shape instanceof ObjectShape ? shape.propShapes : shape;

    return this._derive({ ...this.propShapes, ...propShapes });
  }

  /**
   * Merge properties from the other object shape, and preserve operations of both shapes. Operations of this shape are
   * applied first.
   *
   * If a property with the same key already exists on this object shape then it is overwritten. The output of the new
   * property must be assignable to the output of the overwritten one, since operations rely on it. The index signature
   * of this shape and its {@link keysMode} is preserved intact.
   *
   * **Note:** If shapes have {@link Shape.alter alterations}, they must preserve properties they aren't aware of.
   *
   * @param shape The object shape which properties and operations must be added to this object shape.
   * @returns The new object shape.
   * @template TShapes Properties to add.
   * @see {@link extend}
   */
  extendCompatible<TShapes extends CompatiblePropShapes<TPropShapes>>(
    shape: ObjectShape<TShapes, any>
  ): ObjectShape<Overwrite<TPropShapes, TShapes>, TRestShape>;

  /**
   * Add properties to an object shape, and preserve its operations.
   *
   * If a property with the same key already exists on this object shape then it is overwritten. The output of the new
   * property must be assignable to the output of the overwritten one, since operations rely on it. The index signature
   * of this shape and its {@link keysMode} is preserved intact.
   *
   * **Note:** If this shape has {@link Shape.alter alterations}, they must preserve properties they aren't aware of.
   *
   * @param shapes The properties to add.
   * @returns The new object shape.
   * @template TShapes The shapes of properties to add.
   * @see {@link extend}
   */
  extendCompatible<TShapes extends CompatiblePropShapes<TPropShapes>>(
    shapes: TShapes
  ): ObjectShape<Overwrite<TPropShapes, TShapes>, TRestShape>;

  extendCompatible(shape: ObjectShape<any, any> | Record<string, any>) {
    if (shape instanceof ObjectShape) {
      const extendedShape = this.extend(shape);

      extendedShape.operations = this.operations.concat(shape.operations);

      return extendedShape;
    }

    return copyOperations(this, this.extend(shape));
  }

  /**
   * Returns an object shape that only has properties with listed keys.
   *
   * **Note:** This method returns a shape without any operations.
   *
   * @param keys The array of property keys to pick.
   * @returns The new object shape.
   * @template TKeys The tuple of keys to pick.
   */
  pick<TKeys extends ReadonlyArray<keyof TPropShapes>>(
    keys: TKeys
  ): ObjectShape<Pick<TPropShapes, TKeys[number]>, TRestShape> {
    return this._mapProps(keys, (shape, isListed) => (isListed ? shape : null));
  }

  /**
   * Returns an object shape that doesn't have the listed keys.
   *
   * **Note:** This method returns a shape without any operations.
   *
   * @param keys The array of property keys to omit.
   * @returns The new object shape.
   * @template TKeys The tuple of keys to omit.
   */
  omit<TKeys extends ReadonlyArray<keyof TPropShapes>>(
    keys: TKeys
  ): ObjectShape<Omit<TPropShapes, TKeys[number]>, TRestShape> {
    return this._mapProps(keys, (shape, isListed) => (isListed ? null : shape));
  }

  /**
   * Returns an object shape with all properties marked as optional.
   *
   * **Note:** This method returns a shape without any operations.
   *
   * @returns The new object shape.
   */
  partial(): ObjectShape<OptionalPropShapes<TPropShapes>, TRestShape>;

  /**
   * Returns an object shape with keys marked as optional.
   *
   * **Note:** This method returns a shape without any operations.
   *
   * @param keys The array of property keys to make optional.
   * @returns The new object shape.
   * @template TKeys The array of string keys.
   */
  partial<TKeys extends ReadonlyArray<keyof TPropShapes>>(
    keys: TKeys
  ): ObjectShape<Omit<TPropShapes, TKeys[number]> & OptionalPropShapes<Pick<TPropShapes, TKeys[number]>>, TRestShape>;

  partial(keys?: string[]) {
    return this._mapProps(keys, (shape, isListed) => (isListed ? shape.optional() : shape));
  }

  deepPartial(): DeepPartialObjectShape<TPropShapes, TRestShape> {
    const restShape = this.restShape !== null ? toDeepPartialShape(this.restShape).optional() : null;

    return this._mapProps(undefined, shape => toDeepPartialShape(shape).optional(), restShape);
  }

  /**
   * Returns an object shape with all properties marked as required.
   *
   * @returns The new object shape.
   */
  required(): ObjectShape<RequiredPropShapes<TPropShapes>, TRestShape>;

  /**
   * Returns an object shape with keys marked as required.
   *
   * @param keys The array of property keys to make required.
   * @returns The new object shape.
   * @template TKeys The array of string keys.
   */
  required<TKeys extends ReadonlyArray<keyof TPropShapes>>(
    keys: TKeys
  ): ObjectShape<Omit<TPropShapes, TKeys[number]> & RequiredPropShapes<Pick<TPropShapes, TKeys[number]>>, TRestShape>;

  required(keys?: string[]) {
    return copyOperations(
      this,
      this._mapProps(keys, (shape, isListed) => (isListed ? shape.nonOptional() : shape))
    );
  }

  /**
   * Returns an object shape that allows only known keys and has no index signature.
   *
   * @param options The issue options or the issue message.
   * @returns The new object shape.
   */
  exact(options?: IssueOptions | Message): ObjectShape<TPropShapes, null> {
    const shape = new ObjectShape(this.propShapes, null, this._issueOptions, 'exact');

    shape._exactIssueOptions = options;

    return copyOperations(this, shape);
  }

  /**
   * Returns an object shape that doesn't have an index signature and all unknown keys are stripped.
   *
   * The input isn't changed, it is cloned if there's an unknown key.
   *
   * @returns The new object shape.
   */
  strip(): ObjectShape<TPropShapes, null> {
    return copyOperations(this, new ObjectShape(this.propShapes, null, this._issueOptions, 'stripped'));
  }

  /**
   * Returns an object shape that has an index signature that doesn't constrain values.
   *
   * @returns The new object shape.
   */
  preserve(): ObjectShape<TPropShapes, null> {
    return copyOperations(this, new ObjectShape(this.propShapes, null, this._issueOptions));
  }

  /**
   * Returns an object shape that has an index signature that is constrained by the given shape.
   *
   * @param restShape The shape that constrains values of
   * [a string index signature](https://www.typescriptlang.org/docs/handbook/2/objects.html#index-signatures), or `null`
   * if there's no index signature.
   * @returns The new object shape.
   * @template TShape The index signature shape.
   */
  rest<TShape extends AnyShape | null>(restShape: TShape): ObjectShape<TPropShapes, TShape> {
    return copyOperations(this, new ObjectShape(this.propShapes, restShape, this._issueOptions));
  }

  /**
   * Makes an object readonly: properties cannot be added, removed or updated at runtime.
   */
  readonly(): ReadonlyShape<this> {
    return new ReadonlyShape(this);
  }

  protected _isAsync(): boolean {
    return this.restShape?.isAsync || areAsyncShapes(this.valueShapes);
  }

  protected _getInputs(): readonly unknown[] {
    return objectInputs;
  }

  protected _apply(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Result<InferObject<TPropShapes, TRestShape, '$inferOutput'>> {
    if (!isObject(input)) {
      return [createIssue(CODE_TYPE_OBJECT, input, MESSAGE_TYPE_OBJECT, undefined, options, this._issueOptions)];
    }

    if (this.keysMode === 'exact' || this.restShape !== null) {
      return this._applyInputKeys(input, options, nonce);
    }

    return this._applyShapeKeys(input, options, nonce);
  }

  protected async _applyAsync(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<InferObject<TPropShapes, TRestShape, '$inferOutput'>>> {
    if (!this._isAsync() || !isObject(input)) {
      // Only operations are async, or there's nothing to parse
      return this._apply(input, options, nonce);
    }

    const { keys, keysMode, restShape, operations, valueShapes, _keyIndexMap } = this;

    const isStrippable = keysMode === 'stripped' && restShape === null;

    // `true` if the output has only known keys, they are added in the order of shape keys
    let isStripped = isStrippable && this._hasUnknownKeys(input);

    // Keys of values that must be parsed
    let parsedKeys = keys;

    const unknownKeys: string[] = [];

    if (keysMode === 'exact' || restShape !== null) {
      let seenBitmask: Bitmask = 0;

      const inputKeys: string[] = [];

      for (const key in input) {
        const index = _keyIndexMap.get(key);

        if (index !== undefined) {
          seenBitmask = toggleBit(seenBitmask, index);
        }

        if (index !== undefined || restShape !== null) {
          inputKeys.push(key);
          continue;
        }

        unknownKeys.push(key);

        // Unknown keys are reported by one issue
        if (options.maxIssues !== undefined && options.maxIssues <= 1) {
          break;
        }
      }

      // Known keys that are absent in the input come last
      for (let i = 0; i < keys.length; ++i) {
        if (getBit(seenBitmask, i) === 0) {
          inputKeys.push(keys[i]);
        }
      }

      parsedKeys = inputKeys;
    }

    let output = isStripped ? {} : input;
    let issues = null;
    let childOptions = options;

    // Unknown keys are checked first to avoid excessive async calls
    if (unknownKeys.length !== 0) {
      issues = [this._createExactIssue(input, unknownKeys, options)];

      if (options.maxIssues !== undefined) {
        if (issues.length >= options.maxIssues) {
          return issues;
        }

        childOptions = reduceMaxIssues(options, childOptions, issues.length);
      }
    }

    for (let i = 0; i < parsedKeys.length; ++i) {
      const key = parsedKeys[i];
      const value = input[key];
      const index = parsedKeys === keys ? i : _keyIndexMap.get(key);
      const valueShape = index === undefined ? restShape! : valueShapes[index];

      if (isStripped && (value !== undefined || key in input)) {
        setProperty(output, key, value);
      }

      const result: Result = valueShape.isAsync
        ? await valueShape['_applyAsync'](value, childOptions, nonce)
        : valueShape['_apply'](value, childOptions, nonce);

      if (result === null) {
        continue;
      }

      if (isArray(result)) {
        unshiftIssuesPath(result, key);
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
          isStripped = isStrippable;
          output = isStripped ? pickKeys(input, keys, i) : { ...input };
        }

        setProperty(output, key, result.value);
      }
    }

    if (input !== output) {
      output = isStripped ? restorePrototype(input, output) : restoreClone(input, output);
    }

    return this._applyOperations(input, output, options, issues);
  }

  private _hasUnknownKeys(input: object): boolean {
    const { keys, _keyIndexMap } = this;

    let index = 0;

    for (const key in input) {
      // Usually, input keys have the same order as shape keys
      if (key !== keys[index++] && !_keyIndexMap.has(key)) {
        return true;
      }
    }

    return false;
  }

  private _createExactIssue(input: unknown, unknownKeys: string[], options: ParseOptions): Issue {
    return createIssue(CODE_OBJECT_EXACT, input, MESSAGE_OBJECT_EXACT, unknownKeys, options, this._exactIssueOptions);
  }

  /**
   * Returns an object shape with the same options as this shape, but with different properties.
   */
  private _derive(propShapes: Record<string, AnyShape>, restShape: AnyShape | null = this.restShape) {
    const shape = new ObjectShape<any, any>(propShapes, restShape, this._issueOptions, this.keysMode);

    shape._exactIssueOptions = this._exactIssueOptions;

    return shape;
  }

  /**
   * Derives an object shape with properties returned from the callback. If `null` is returned then the property is
   * omitted.
   *
   * @param listedKeys The array of keys passed by a user, or `undefined` if all keys are listed.
   * @param cb Returns the shape of the property.
   * @param restShape The shape of unknown properties.
   */
  private _mapProps(
    listedKeys: readonly PropertyKey[] | undefined,
    cb: (shape: AnyShape, isListed: boolean) => AnyShape | null,
    restShape?: AnyShape | null
  ) {
    const { keys, valueShapes } = this;
    const propShapes = {};

    // Keys of an object literal may be numbers
    const keySet = new Set(listedKeys !== undefined ? listedKeys.map(String) : keys);

    for (let i = 0; i < keys.length; ++i) {
      const shape = cb(valueShapes[i], keySet.has(keys[i]));

      if (shape !== null) {
        setProperty(propShapes, keys[i], shape);
      }
    }

    return this._derive(propShapes, restShape);
  }

  /**
   * Unknown keys aren't checked, they are either preserved as is, or stripped.
   */
  private _applyShapeKeys(input: Record<string, any>, options: ParseOptions, nonce: number): Result {
    const { keys, keysMode, operations, valueShapes } = this;

    const keysLength = keys.length;

    // `true` if the output has only known keys, they are added in the order of shape keys
    let isStripped = keysMode === 'stripped' && this._hasUnknownKeys(input);

    let output = isStripped ? {} : input;
    let issues = null;
    let childOptions = options;

    for (let i = 0; i < keysLength; ++i) {
      const key = keys[i];
      const value = input[key];

      if (isStripped && (value !== undefined || key in input)) {
        setProperty(output, key, value);
      }

      const result = valueShapes[i]['_apply'](value, childOptions, nonce);

      if (result === null) {
        continue;
      }

      if (isArray(result)) {
        unshiftIssuesPath(result, key);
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
          isStripped = keysMode === 'stripped';
          output = isStripped ? pickKeys(input, keys, i) : { ...input };
        }

        setProperty(output, key, result.value);
      }
    }

    if (input !== output) {
      output = isStripped ? restorePrototype(input, output) : restoreClone(input, output);
    }

    return this._applyOperations(input, output, options, issues) as Result;
  }

  /**
   * Unknown keys are either parsed with a {@link ObjectShape.restShape}, or cause an issue.
   */
  private _applyInputKeys(input: Record<string, any>, options: ParseOptions, nonce: number): Result {
    const { keys, restShape, operations, valueShapes, _keyIndexMap } = this;

    const keysLength = keys.length;

    let output = input;
    let issues = null;
    let childOptions = options;

    let seenCount = 0;
    let seenBitmask: Bitmask = 0;

    let unknownKeys: string[] | null = null;

    for (const key in input) {
      // Usually, input keys have the same order as shape keys
      const index = keys[seenCount] === key ? seenCount : _keyIndexMap.get(key);

      let valueShape: AnyShape | null = restShape;

      // The key is known
      if (index !== undefined) {
        ++seenCount;
        seenBitmask = toggleBit(seenBitmask, index);

        valueShape = valueShapes[index];
      }

      // The key is known or indexed
      if (valueShape !== null) {
        const result = valueShape['_apply'](input[key], childOptions, nonce);

        if (result === null) {
          continue;
        }

        if (isArray(result)) {
          unshiftIssuesPath(result, key);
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
            output = { ...input };
          }

          setProperty(output, key, result.value);
        }

        continue;
      }

      // Unknown keys raise an issue
      if (unknownKeys === null) {
        unknownKeys = [key];
      } else {
        unknownKeys.push(key);
      }

      // Unknown keys are reported by one issue, stop if it is the last one that can be raised
      if (childOptions.maxIssues !== undefined && childOptions.maxIssues <= 1) {
        break;
      }
    }

    // Raise unknown keys issue
    if (unknownKeys !== null) {
      issues = concatIssues(issues, [this._createExactIssue(input, unknownKeys, options)]);

      if (options.maxIssues !== undefined) {
        if (issues.length >= options.maxIssues) {
          return issues;
        }

        childOptions = reduceMaxIssues(options, childOptions, issues.length);
      }
    }

    // Parse absent known keys
    if (seenCount !== keysLength) {
      for (let i = 0; i < keysLength; ++i) {
        if (getBit(seenBitmask, i) === 1) {
          continue;
        }

        const key = keys[i];
        const value = input[key];
        const result = valueShapes[i]['_apply'](value, childOptions, nonce);

        if (result === null) {
          continue;
        }

        if (isArray(result)) {
          unshiftIssuesPath(result, key);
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
            output = { ...input };
          }

          setProperty(output, key, result.value);
        }
      }
    }

    if (input !== output) {
      output = restoreClone(input, output);
    }

    return this._applyOperations(input, output, options, issues) as Result;
  }
}
