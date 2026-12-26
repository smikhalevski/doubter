import type { AnyShape, NotShape, Shape } from '../shape/Shape.ts';
import type { IssueOptions, Message } from '../types.ts';
import { any } from './any.ts';

/**
 * Creates the shape that only allows values that don't conform the shape.
 *
 * @param shape The shape to which the output must not conform.
 * @param options The issue options or the issue message.
 * @template TExcludedShape The shape to which the output must not conform.
 * @group DSL
 */
export function not<TExcludedShape extends AnyShape>(
  shape: TExcludedShape,
  options?: IssueOptions | Message
): NotShape<Shape, TExcludedShape> {
  return any().not(shape, options);
}
