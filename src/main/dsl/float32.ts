import '../plugin/number-essentials.js';
import { NumberShape } from '../shape/NumberShape.js';
import { IssueOptions, Message } from '../types.js';
import { number } from './number.js';

const MIN_VALUE = -0xffffff00000000000000000000000000;
const MAX_VALUE = 0xffffff00000000000000000000000000;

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
