import { ConstShape } from '../shape/ConstShape.ts';
import type { IssueOptions, Message } from '../types.ts';

const defaultShape = new ConstShape(null);

/**
 * Creates the shape that requires an input to be equal to `null`.
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function null_(options?: IssueOptions | Message): ConstShape<null> {
  return options === undefined ? defaultShape : new ConstShape(null, options);
}
