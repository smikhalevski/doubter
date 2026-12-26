import { BooleanShape } from '../shape/BooleanShape.ts';
import type { IssueOptions, Message } from '../types.ts';

const defaultShape = new BooleanShape();

/**
 * Creates the boolean shape.
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function boolean(options?: IssueOptions | Message): BooleanShape {
  return options === undefined ? defaultShape : new BooleanShape(options);
}
