import { NEVER } from '../coerce/never.ts';
import { CODE_TYPE_INTERSECTION, MESSAGE_TYPE_INTERSECTION } from '../constants.ts';
import { isArray, isEqual, isValidDate } from '../internal/lang.ts';
import { hasOwn, setProperty } from '../internal/objects.ts';
import { areAsyncShapes, concatIssues, reduceMaxIssues, toDeepPartialShape } from '../internal/shapes.ts';
import { distributeTypes } from '../internal/types.ts';
import { Type } from '../Type.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import type { AnyShape, DeepPartialProtocol, DeepPartialShape } from './Shape.ts';
import { Shape } from './Shape.ts';

/**
 * Intersects inputs or outputs of shapes.
 */
// prettier-ignore
type InferIntersection<TShape extends AnyShape, TInferSide extends '$inferInput' | '$inferOutput'> =
  (TShape extends any ? (value: TShape[TInferSide]) => void : never) extends (value: infer T) => void ? T : never;

type DeepPartialIntersectionShape<TShapes extends readonly AnyShape[]> = IntersectionShape<{
  [K in keyof TShapes]: DeepPartialShape<TShapes[K]>;
}>;

/**
 * The shape that requires an input to conform all given shapes.
 *
 * @template TShapes The array of shapes that comprise an intersection.
 * @group Shapes
 */
export class IntersectionShape<out TShapes extends readonly AnyShape[]>
  extends Shape<InferIntersection<TShapes[number], '$inferInput'>, InferIntersection<TShapes[number], '$inferOutput'>>
  implements DeepPartialProtocol<DeepPartialIntersectionShape<TShapes>>
{
  /**
   * The array of shapes that comprise an intersection.
   */
  readonly shapes: TShapes;

  /**
   * The issue options or the issue message.
   */
  protected _options;

  /**
   * Creates a new {@link IntersectionShape} instance.
   *
   * @param shapes The array of shapes that comprise an intersection.
   * @param options The issue options or the issue message.
   * @template TShapes The array of shapes that comprise an intersection.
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
    return new IntersectionShape(shapes);
  }

  deepPartial(): DeepPartialIntersectionShape<TShapes> {
    return new IntersectionShape<any>(this.shapes.map(toDeepPartialShape), this._options);
  }

  protected _isAsync(): boolean {
    return areAsyncShapes(this.shapes);
  }

  protected _getInputs(): readonly unknown[] {
    return distributeTypes(this.shapes.map(shape => shape.inputs));
  }

  protected _apply(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Result<InferIntersection<TShapes[number], '$inferOutput'>> {
    const { shapes } = this;

    let output = input;
    let issues = null;
    let childOptions = options;

    for (let i = 0; i < shapes.length; ++i) {
      const result = shapes[i]['_apply'](input, childOptions, nonce);

      if (isArray(result)) {
        issues = concatIssues(issues, result);

        if (options.maxIssues !== undefined) {
          if (issues.length >= options.maxIssues) {
            return issues;
          }

          childOptions = reduceMaxIssues(options, childOptions, issues.length);
        }

        continue;
      }

      if (issues !== null) {
        // The output isn't used if there are issues
        continue;
      }

      const shapeOutput = result === null ? input : result.value;

      if (output !== shapeOutput) {
        output = i === 0 ? shapeOutput : mergeValues(output, shapeOutput);
      }
    }

    return issues === null ? (this._applyMergedOutput(input, output, options) as Result) : issues;
  }

  protected async _applyAsync(
    input: any,
    options: ParseOptions,
    nonce: number
  ): Promise<Result<InferIntersection<TShapes[number], '$inferOutput'>>> {
    if (!this._isAsync()) {
      // Only operations are async
      return this._apply(input, options, nonce);
    }

    const { shapes } = this;

    let output = input;
    let issues = null;
    let childOptions = options;

    for (let i = 0; i < shapes.length; ++i) {
      const shape = shapes[i];
      const result: Result = shape.isAsync
        ? await shape['_applyAsync'](input, childOptions, nonce)
        : shape['_apply'](input, childOptions, nonce);

      if (isArray(result)) {
        issues = concatIssues(issues, result);

        if (options.maxIssues !== undefined) {
          if (issues.length >= options.maxIssues) {
            return issues;
          }

          childOptions = reduceMaxIssues(options, childOptions, issues.length);
        }

        continue;
      }

      if (issues !== null) {
        // The output isn't used if there are issues
        continue;
      }

      const shapeOutput = result === null ? input : result.value;

      if (output !== shapeOutput) {
        output = i === 0 ? shapeOutput : mergeValues(output, shapeOutput);
      }
    }

    return issues === null ? this._applyMergedOutput(input, output, options) : issues;
  }

  /**
   * Checks that outputs of shapes were merged and applies operations.
   */
  private _applyMergedOutput(input: any, output: unknown, options: ParseOptions): Result | Promise<Result> {
    if (output === NEVER) {
      return [createIssue(CODE_TYPE_INTERSECTION, input, MESSAGE_TYPE_INTERSECTION, undefined, options, this._options)];
    }

    return this._applyOperations(input, output, options, null);
  }
}

/**
 * Merges values into one, or returns {@link NEVER} if values are incompatible.
 */
export function mergeValues(a: any, b: any): any {
  if (isEqual(a, b)) {
    return a;
  }

  const type = Type.of(a);

  if (a === NEVER || b === NEVER || type !== Type.of(b)) {
    return NEVER;
  }

  if (type === Type.OBJECT) {
    const output = { ...a };

    for (const key in b) {
      const value = hasOwn(output, key) ? mergeValues(output[key], b[key]) : b[key];

      if (value === NEVER) {
        return NEVER;
      }

      setProperty(output, key, value);
    }

    return output;
  }

  if (type === Type.ARRAY) {
    if (a.length !== b.length) {
      return NEVER;
    }

    const output = a.slice(0);

    for (let i = 0; i < output.length; ++i) {
      if ((output[i] = mergeValues(a[i], b[i])) === NEVER) {
        return NEVER;
      }
    }

    return output;
  }

  if (type === Type.DATE && isValidDate(a) && isValidDate(b) && a.getTime() === b.getTime()) {
    return a;
  }

  return NEVER;
}
