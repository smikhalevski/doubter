import { ObjectShape } from '../shape/ObjectShape.js';
import { AnyShape } from '../shape/Shape.js';
import { IssueOptions, Message } from '../types.js';

/**
 * Creates the object shape.
 *
 * Shortcut for:
 * ```
 * d.object(propShapes).exact()
 * ```
 *
 * @param propShapes The mapping from an object key to a corresponding shape.
 * @param options The issue options or the issue message.
 * @template PropShapes The mapping from a string object key to a corresponding value shape.
 * @group DSL
 */
export function exactObject<PropShapes extends Record<string, AnyShape>>(
  propShapes: PropShapes,
  options?: IssueOptions | Message
): ObjectShape<PropShapes, null> {
  return new ObjectShape(propShapes, null, options).exact(options);
}
