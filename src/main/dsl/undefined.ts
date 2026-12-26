import { ConstShape } from '../shape/ConstShape.ts';
import type { IssueOptions, Message } from '../types.ts';

const defaultShape = new ConstShape(undefined);

/**
 * Creates the shape that requires an input to be equal to `undefined`.
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function undefined_(options?: IssueOptions | Message): ConstShape<undefined> {
  return options === undefined ? defaultShape : new ConstShape(undefined, options);
}
