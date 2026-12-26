import '../plugin/number-essentials.js';
import { NumberShape } from '../shape/NumberShape.js';
import { IssueOptions, Message } from '../types.js';
import { int } from './int.js';

const MAX_VALUE = 0x7fffffff;
const MIN_VALUE = -MAX_VALUE - 1;

const defaultShape = int().between(MIN_VALUE, MAX_VALUE);

/**
 * Creates the shape of a 32-bit signed integer.
 *
 * Shortcut for:
 * ```
 * d.number().int().between(-0x80000000, 0x7fffffff)
 * ```
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function int32(options?: IssueOptions | Message): NumberShape {
  return options === undefined ? defaultShape : int(options).between(MIN_VALUE, MAX_VALUE, options);
}
