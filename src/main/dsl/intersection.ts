import { IntersectionShape } from '../shape/IntersectionShape.ts';
import type { AnyShape } from '../shape/Shape.ts';
import type { IssueOptions, Message } from '../types.ts';

/**
 * Creates an intersection shape that tries to parse the input with all provided shapes and merge parsing results.
 *
 * @param shapes The array of shapes.
 * @param options The issue options or the issue message.
 * @template TShapes The tuple of intersected shapes.
 * @group DSL
 */
export function intersection<TShapes extends readonly [AnyShape, ...AnyShape[]]>(
  shapes: TShapes,
  options?: IssueOptions | Message
): IntersectionShape<TShapes> {
  return new IntersectionShape<TShapes>(shapes, options);
}
