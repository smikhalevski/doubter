import { ConstShape } from '../shape/ConstShape.ts';
import type { IssueOptions, Message } from '../types.ts';

const defaultShape = new ConstShape(NaN);

/**
 * Creates the shape that requires an input to be equal to `NaN`.
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function nan(options?: IssueOptions | Message): ConstShape<number> {
  return options === undefined ? defaultShape : new ConstShape(NaN, options);
}
