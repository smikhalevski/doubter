import '../plugin/string-essentials.ts';
import type { StringShape } from '../shape/StringShape.ts';
import type { IssueOptions, Message } from '../types.ts';
import { string } from './string.ts';

const defaultShape = string().url();

/**
 * Creates the string shape that requires input to be parsable as a {@link URL}.
 *
 * Shortcut for:
 * ```
 * d.string().url()
 * ```
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function url(options?: IssueOptions | Message): StringShape {
  return options === undefined ? defaultShape : string(options).url(options);
}
