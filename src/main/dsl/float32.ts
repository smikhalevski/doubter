import '../plugin/number-essentials.ts';
import type { NumberShape } from '../shape/NumberShape.ts';
import type { IssueOptions, Message } from '../types.ts';
import { number } from './number.ts';

const MAX_VALUE = 0xffffff00000000000000000000000000;
const MIN_VALUE = -MAX_VALUE;

const defaultShape = number().between(MIN_VALUE, MAX_VALUE);

/**
 * Creates the shape of a finite number that is in the range of a 32-bit float. The precision isn't checked.
 *
 * Shortcut for:
 * ```
 * d.number().between(-0xffffff00000000000000000000000000, 0xffffff00000000000000000000000000)
 * ```
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function float32(options?: IssueOptions | Message): NumberShape {
  return options === undefined ? defaultShape : number(options).between(MIN_VALUE, MAX_VALUE, options);
}
