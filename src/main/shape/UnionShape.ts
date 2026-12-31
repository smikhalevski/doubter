import { CODE_TYPE_UNION, MESSAGE_TYPE_UNION } from '../constants.ts';
import { unique } from '../internal/arrays.ts';
import { isArray, isObject } from '../internal/lang.ts';
import { defineReadonlyProperty } from '../internal/objects.ts';
import { areAsyncShapes, MAX_COMPARISON_COUNT, toDeepPartialShape } from '../internal/shapes.ts';
import { isType } from '../internal/types.ts';
import { Type } from '../Type.ts';
import type { Issue, IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { ObjectShape } from './ObjectShape.ts';
import type { AnyShape, DeepPartialProtocol, DeepPartialShape, InferInput, InferOutput } from './Shape.ts';
import { Shape } from './Shape.ts';

type DeepPartialUnionShape<TShapes extends readonly AnyShape[]> = UnionShape<{
  [K in keyof TShapes]: DeepPartialShape<TShapes[K]>;
}>;

/**
 * The shape that requires an input to conform at least one of shapes.
 *
 * @template TShapes The array of shapes that comprise a union.
 * @group Shapes
 */
export class UnionShape<out TShapes extends readonly AnyShape[]>
  extends Shape<InferInput<TShapes[number]>, InferOutput<TShapes[number]>>
  implements DeepPartialProtocol<DeepPartialUnionShape<TShapes>>
{
  /**
   * The array of shapes that comprise a union.
   */
  readonly shapes: TShapes;

  /**
   * The issue options or the issue message.
   */
  protected _options;

  /**
   * Creates a new {@link UnionShape} instance.
   *
   * @param shapes The array of shapes that comprise a union.
   * @param options The issue options or the issue message.
   * @template TShapes The array of shapes that comprise a union.
   */
  constructor(shapes: TShapes, options?: IssueOptions | Message) {
    super();

    this.shapes = shapes;

    this._options = options;
  }

  at(key: unknown): AnyShape | null {
    const shapes = [];

    for (let i = 0; i < this.shapes.length; ++i) {
      const valueShape = this.shapes[i].at(key);

      if (valueShape !== null) {
        shapes.push(valueShape);
      }
    }

    if (shapes.length === 0) {
      return null;
    }
    if (shapes.length === 1) {
      return shapes[0];
    }
    return new UnionShape(shapes);
  }

  deepPartial(): DeepPartialUnionShape<TShapes> {
    return new UnionShape<any>(this.shapes.map(toDeepPartialShape), this._options);
  }

  /**
   * Returns an array of shapes that should be applied to the input.
   */
  private get _lookup(): LookupCallback {
    return defineReadonlyProperty(this, '_lookup', createLookup(unique(this.shapes)));
  }

  protected _isAsync(): boolean {
    return areAsyncShapes(this.shapes);
  }

  protected _getInputs(): readonly unknown[] {
    return this.shapes.flatMap(shape => shape.inputs);
  }

  protected _apply(input: unknown, options: ParseOptions, nonce: number): Result<InferOutput<TShapes[number]>> {
    const shapes = this._lookup(input);
    const shapesLength = shapes.length;

    let issueGroups: Issue[][] | null = null;

    for (let i = 0; i < shapesLength; ++i) {
      const result = shapes[i]['_apply'](input, options, nonce);

      if (result === null || !isArray(result)) {
        return this._applyOperations(input, result === null ? input : result.value, options, null) as Result;
      }

      if (shapesLength === 1) {
        return result;
      }

      if (issueGroups === null) {
        issueGroups = [result];
      } else {
        issueGroups.push(result);
      }
    }

    return [this._createUnionIssue(input, issueGroups, options)];
  }

  protected async _applyAsync(
    input: unknown,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<InferOutput<TShapes[number]>>> {
    if (!this._isAsync()) {
      // Only operations are async
      return this._apply(input, options, nonce);
    }

    const shapes = this._lookup(input);
    const shapesLength = shapes.length;

    let issueGroups: Issue[][] | null = null;

    for (let i = 0; i < shapesLength; ++i) {
      const shape = shapes[i];
      const result: Result = shape.isAsync
        ? await shape['_applyAsync'](input, options, nonce)
        : shape['_apply'](input, options, nonce);

      if (result === null || !isArray(result)) {
        return this._applyOperations(input, result === null ? input : result.value, options, null);
      }

      if (shapesLength === 1) {
        return result;
      }

      if (issueGroups === null) {
        issueGroups = [result];
      } else {
        issueGroups.push(result);
      }
    }

    return [this._createUnionIssue(input, issueGroups, options)];
  }

  private _createUnionIssue(input: unknown, issueGroups: Issue[][] | null, options: ParseOptions): Issue {
    const param = { inputs: this.inputs, issueGroups };

    return createIssue(CODE_TYPE_UNION, input, MESSAGE_TYPE_UNION, param, options, this._options);
  }
}

type ObjectShapeLike = ObjectShape<Record<string, AnyShape>, AnyShape | null>;

export type LookupCallback = (input: any) => readonly AnyShape[];

export interface Discriminator {
  /**
   * The discriminator property key.
   */
  key: string;

  /**
   * Values for each object shape.
   */
  valueGroups: Array<ReadonlyArray<unknown>>;
}

export function createLookup(shapes: readonly AnyShape[]): LookupCallback {
  const emptyArray: AnyShape[] = [];

  const buckets: { [type: string]: AnyShape[] } = {
    object: emptyArray,
    array: emptyArray,
    function: emptyArray,
    string: emptyArray,
    symbol: emptyArray,
    number: emptyArray,
    bigint: emptyArray,
    boolean: emptyArray,
    date: emptyArray,
    promise: emptyArray,
    set: emptyArray,
    map: emptyArray,
    null: emptyArray,
    undefined: emptyArray,
  };

  const bucketNames = Object.keys(buckets);

  for (let i = 0; i < shapes.length; ++i) {
    const shape = shapes[i];
    const { inputs } = shape;
    const typeNames = inputs[0] === Type.UNKNOWN ? bucketNames : unique(inputs.map(input => Type.of(input).name));

    for (let j = 0; j < typeNames.length; ++j) {
      buckets[typeNames[j]] = buckets[typeNames[j]].concat(shape);
    }
  }

  const objectShapes = getObjectShapes(shapes);
  const isObjectUnion = objectShapes.length === shapes.length;
  const discriminator = getDiscriminator(shapes);

  if (discriminator === null) {
    if (isObjectUnion) {
      return input => (isObject(input) ? objectShapes : emptyArray);
    }

    return input => {
      const type = Type.of(input);

      // A type that is passed as an input is an object
      return buckets[type === input ? 'object' : type.name];
    };
  }

  const lookupObject = createDiscriminatorLookup(objectShapes, discriminator);

  if (isObjectUnion) {
    return lookupObject;
  }

  return input => {
    const type = Type.of(input);

    // A type that is passed as an input is an object
    return type === Type.OBJECT || type === input ? lookupObject(input) : buckets[type.name];
  };
}

/**
 * Creates a lookup that uses a discriminator to detect which shape to use.
 */
export function createDiscriminatorLookup(shapes: ObjectShapeLike[], discriminator: Discriminator): LookupCallback {
  const { key, valueGroups } = discriminator;
  const shapesByValue = new Map<unknown, readonly AnyShape[]>();
  const emptyArray: AnyShape[] = [];

  for (let i = 0; i < shapes.length; ++i) {
    const shapeGroup = [shapes[i]];

    for (let j = 0; j < valueGroups[i].length; ++j) {
      shapesByValue.set(valueGroups[i][j], shapeGroup);
    }
  }

  // NaN cannot be used with indexOf
  if (shapesByValue.size > MAX_COMPARISON_COUNT || shapesByValue.has(NaN)) {
    return input => (isObject(input) && shapesByValue.get(input[key])) || emptyArray;
  }

  const values = Array.from(shapesByValue.keys());
  const shapeGroups = Array.from(shapesByValue.values());

  return input => {
    const index = isObject(input) ? values.indexOf(input[key]) : -1;

    return index === -1 ? emptyArray : shapeGroups[index];
  };
}

/**
 * Returns object shapes of the union, a {@link Discriminator} is used to pick one of them.
 */
export function getObjectShapes(shapes: readonly AnyShape[]): ObjectShapeLike[] {
  return shapes.filter(shape => shape instanceof ObjectShape);
}

/**
 * Returns `true` if the union applies the shape to plain objects.
 */
export function acceptsObjects({ inputs }: AnyShape): boolean {
  return inputs[0] === Type.UNKNOWN || inputs.some(input => Type.of(input) === Type.OBJECT);
}

/**
 * Discriminator conforms the following rules:
 *
 * - There are several object shapes in the union, and other shapes don't accept objects;
 * - A key that is common for all object shapes;
 * - Values that correspond to the key are discrete;
 * - Values uniquely identify each shape.
 */
export function getDiscriminator(unionShapes: readonly AnyShape[]): Discriminator | null {
  const shapes = getObjectShapes(unionShapes);

  if (shapes.length < 2 || shapes.length !== unionShapes.filter(acceptsObjects).length) {
    return null;
  }

  const { keys } = shapes[0];
  const seenValues = new Set();
  const valueGroups = [];

  next: for (let i = 0; i < keys.length; ++i) {
    const key = keys[i];

    seenValues.clear();

    for (let j = 0; j < shapes.length; ++j) {
      const valueShape = shapes[j].propShapes[key];

      let inputs;

      if (!(valueShape instanceof Shape) || (inputs = valueShape.inputs).length === 0 || inputs.some(isType)) {
        // No such known key in an object, or not a literal
        continue next;
      }

      for (let k = 0; k < inputs.length; ++k) {
        if (seenValues.has(inputs[k])) {
          // Non-unique value
          continue next;
        }

        seenValues.add(inputs[k]);
      }

      valueGroups[j] = inputs;
    }

    return { key, valueGroups };
  }

  return null;
}
