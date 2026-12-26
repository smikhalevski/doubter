import { AnyShape } from '../shape/Shape.js';
import { UnionShape } from '../shape/UnionShape.js';
import { IssueOptions, Message } from '../types.js';

/**
 * Creates a union shape that tries to parse the input with one of the provided shapes.
 *
 * @param shapes The array of shapes to try.
 * @param options The issue options or the issue message.
 * @template TShapes The tuple of united shapes.
 * @group DSL
 */
export function union<TShapes extends readonly [AnyShape, ...AnyShape[]]>(
  shapes: TShapes,
  options?: IssueOptions | Message
): UnionShape<TShapes> {
  return new UnionShape<TShapes>(shapes, options);
}
