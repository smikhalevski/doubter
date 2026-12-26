import { ObjectShape } from '../shape/ObjectShape.ts';
import type { AnyShape } from '../shape/Shape.ts';
import type { IssueOptions, Message } from '../types.ts';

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
 * @template TPropShapes The mapping from a string object key to a corresponding value shape.
 * @group DSL
 */
export function exactObject<TPropShapes extends Record<string, AnyShape>>(
  propShapes: TPropShapes,
  options?: IssueOptions | Message
): ObjectShape<TPropShapes, null> {
  return new ObjectShape(propShapes, null, options).exact(options);
}
