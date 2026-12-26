import { BigIntShape } from '../shape/BigIntShape.ts';
import type { IssueOptions, Message } from '../types.ts';

const defaultShape = new BigIntShape();

/**
 * Creates the bigint shape.
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function bigint(options?: IssueOptions | Message): BigIntShape {
  return options === undefined ? defaultShape : new BigIntShape(options);
}
