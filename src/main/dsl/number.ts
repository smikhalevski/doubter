import { NumberShape } from '../shape/NumberShape.ts';
import type { IssueOptions, Message } from '../types.ts';

const defaultShape = new NumberShape();

/**
 * Creates the number shape.
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function number(options?: IssueOptions | Message): NumberShape {
  return options === undefined ? defaultShape : new NumberShape(options);
}
