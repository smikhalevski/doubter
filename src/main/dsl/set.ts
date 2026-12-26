import { SetShape } from '../shape/SetShape.ts';
import type { AnyShape } from '../shape/Shape.ts';
import type { IssueOptions, Message } from '../types.ts';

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
