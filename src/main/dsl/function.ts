import { isArray } from '../internal/lang.js';
import { ArrayShape } from '../shape/ArrayShape.js';
import { FunctionShape } from '../shape/FunctionShape.js';
import { AnyShape, Shape } from '../shape/Shape.js';
import { IssueOptions, Message } from '../types.js';

/**
 * Creates a shape of a function that has no arguments.
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function function_(options?: IssueOptions | Message): FunctionShape<ArrayShape<[], null>, null, null>;

/**
 * Creates a shape of a function with arguments parsed by corresponding shapes in the `argShapes` array.
 *
 * @param argShapes The array of argument shapes.
 * @param options The issue options or the issue message.
 * @template TArgShapes The array of argument shapes.
 * @group DSL
 */
export function function_<TArgShapes extends readonly [AnyShape, ...AnyShape[]] | []>(
  argShapes: TArgShapes,
  options?: IssueOptions | Message
): FunctionShape<ArrayShape<TArgShapes, null>, null, null>;

/**
 * Creates a shape of a function with arguments parsed by an array shape.
 *
 * @param argsShape The shape of the array of arguments.
 * @param options The issue options or the issue message.
 * @template TArgsShape The shape of the array of arguments.
 * @group DSL
 */
export function function_<TArgsShape extends Shape<readonly any[], readonly any[]>>(
  argsShape: TArgsShape,
  options?: IssueOptions | Message
): FunctionShape<TArgsShape, null, null>;

export function function_(argsShape?: Shape | AnyShape[] | IssueOptions | Message, options?: IssueOptions | Message) {
  if (isArray(argsShape)) {
    argsShape = new ArrayShape(argsShape, null);
  }

  if (!(argsShape instanceof Shape)) {
    options = argsShape;
    argsShape = new ArrayShape([], null);
  }

  return new FunctionShape(argsShape as Shape, null, null, options);
}
