import { StringShape } from '../shape/StringShape.ts';
import type { IssueOptions, Message } from '../types.ts';

const defaultShape = new StringShape();

/**
 * Creates the string shape.
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function string(options?: IssueOptions | Message): StringShape {
  return options === undefined ? defaultShape : new StringShape(options);
}
