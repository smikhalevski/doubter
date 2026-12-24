import { ArrayShape } from '../shape/ArrayShape.js';
import { AnyShape, Shape } from '../shape/Shape.js';
import { IssueOptions, Message } from '../types.js';
import { any } from './any.js';

/**
 * Creates the unconstrained array shape.
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function array(options?: IssueOptions | Message): ArrayShape<[], Shape>;

/**
 * Creates the array shape with elements that conform the element shape.
 *
 * @param restShape The shape of an array element.
 * @param options The issue options or the issue message.
 * @template RestShape The shape of an array element.
 * @group DSL
 */
export function array<RestShape extends AnyShape>(
  restShape: RestShape,
  options?: IssueOptions | Message
): ArrayShape<[], RestShape>;

export function array(
  restShape?: AnyShape | IssueOptions | Message,
  options?: IssueOptions | Message
): ArrayShape<[], AnyShape> {
  if (restShape instanceof Shape) {
    return new ArrayShape([], restShape, options);
  }

  return new ArrayShape([], any(), restShape);
}
