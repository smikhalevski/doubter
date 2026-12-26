import { identity } from '../internal/lang.js';
import { LazyShape } from '../shape/LazyShape.js';
import { AnyShape, InferInput } from '../shape/Shape.js';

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
