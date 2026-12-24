import { SetShape } from '../shape/SetShape.js';
import { AnyShape } from '../shape/Shape.js';
import { IssueOptions, Message } from '../types.js';

/**
 * Creates the {@link Set} instance shape.
 *
 * @param valueShape The value shape.
 * @param options The issue options or the issue message.
 * @template ValueShape The value shape.
 * @group DSL
 */
export function set<ValueShape extends AnyShape>(
  valueShape: ValueShape,
  options?: IssueOptions | Message
): SetShape<ValueShape> {
  return new SetShape(valueShape, options);
}
