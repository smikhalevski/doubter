import { DateShape } from '../shape/DateShape.ts';
import type { IssueOptions, Message } from '../types.ts';

const defaultShape = new DateShape();

/**
 * Creates the {@link Date} shape.
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function date(options?: IssueOptions | Message): DateShape {
  return options === undefined ? defaultShape : new DateShape(options);
}
