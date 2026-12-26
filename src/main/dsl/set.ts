import { SetShape } from '../shape/SetShape.js';
import { AnyShape } from '../shape/Shape.js';
import { IssueOptions, Message } from '../types.js';

/**
 * Creates the {@link Set} instance shape.
 *
 * @param valueShape The value shape.
 * @param options The issue options or the issue message.
 * @template TValueShape The value shape.
 * @group DSL
 */
export function set<TValueShape extends AnyShape>(
  valueShape: TValueShape,
  options?: IssueOptions | Message
): SetShape<TValueShape> {
  return new SetShape(valueShape, options);
}
