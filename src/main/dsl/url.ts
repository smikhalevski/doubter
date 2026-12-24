import '../plugin/string-essentials.js';
import { StringShape } from '../shape/StringShape.js';
import { IssueOptions, Message } from '../types.js';
import { string } from './string.js';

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
