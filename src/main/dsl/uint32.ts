import '../plugin/number-essentials.ts';
import type { NumberShape } from '../shape/NumberShape.ts';
import type { IssueOptions, Message } from '../types.ts';
import { int } from './int.ts';

const MIN_VALUE = 0;
const MAX_VALUE = 0xffffffff;

const defaultShape = int().between(MIN_VALUE, MAX_VALUE);

/**
 * Creates the shape of a 32-bit unsigned integer.
 *
 * Shortcut for:
 * ```
 * d.number().int().between(0, 0xffffffff)
 * ```
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function uint32(options?: IssueOptions | Message): NumberShape {
  return options === undefined ? defaultShape : int(options).between(MIN_VALUE, MAX_VALUE, options);
}
