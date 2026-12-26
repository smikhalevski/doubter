import { PromiseShape } from '../shape/PromiseShape.js';
import { AnyShape, Shape } from '../shape/Shape.js';
import { IssueOptions, Message } from '../types.js';

/**
 * Creates the {@link Promise} instance shape.
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function promise(options?: IssueOptions | Message): PromiseShape<null>;

/**
 * Creates the {@link Promise} instance shape that validates the fulfillment value.
 *
 * @param valueShape The shape of the resolved value.
 * @param options The issue options or the issue message.
 * @template TValueShape The shape of the resolved value.
 * @group DSL
 */
export function promise<TValueShape extends AnyShape>(
  valueShape: TValueShape,
  options?: IssueOptions | Message
): PromiseShape<TValueShape>;

export function promise(
  valueShape?: AnyShape | IssueOptions | Message,
  options?: IssueOptions | Message
): PromiseShape<AnyShape | null> {
  if (valueShape instanceof Shape) {
    return new PromiseShape(valueShape, options);
  }

  return new PromiseShape(null, valueShape);
}
