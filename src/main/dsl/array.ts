import { ArrayShape } from '../shape/ArrayShape.ts';
import type { AnyShape } from '../shape/Shape.ts';
import { Shape } from '../shape/Shape.ts';
import type { IssueOptions, Message } from '../types.ts';
import { any } from './any.ts';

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
 * @template TRestShape The shape of an array element.
 * @group DSL
 */
export function array<TRestShape extends AnyShape>(
  restShape: TRestShape,
  options?: IssueOptions | Message
): ArrayShape<[], TRestShape>;

export function array(
  restShape?: AnyShape | IssueOptions | Message,
  options?: IssueOptions | Message
): ArrayShape<[], AnyShape> {
  if (restShape instanceof Shape) {
    return new ArrayShape([], restShape, options);
  }

  return new ArrayShape([], any(), restShape);
}
