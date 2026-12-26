import { identity } from '../internal/lang.ts';
import { LazyShape } from '../shape/LazyShape.ts';
import type { AnyShape, InferInput } from '../shape/Shape.ts';

/**
 * Creates the shape that resolves the underlying shape on-demand.
 *
 * @param shapeProvider The provider that returns the resolved shape.
 * @template TProvidedShape The provided shape.
 * @group DSL
 */
export function lazy<TProvidedShape extends AnyShape>(
  shapeProvider: () => TProvidedShape
): LazyShape<TProvidedShape, InferInput<TProvidedShape>> {
  return new LazyShape(shapeProvider, identity);
}
