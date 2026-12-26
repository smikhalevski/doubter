import { NeverShape } from '../shape/NeverShape.ts';
import type { IssueOptions, Message } from '../types.ts';

const defaultShape = new NeverShape();

/**
 * Creates the shape that always raises an issue.
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function never(options?: IssueOptions | Message): NeverShape {
  return options === undefined ? defaultShape : new NeverShape(options);
}
