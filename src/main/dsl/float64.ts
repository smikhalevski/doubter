import '../plugin/number-essentials.js';
import { NumberShape } from '../shape/NumberShape.js';
import { IssueOptions, Message } from '../types.js';
import { number } from './number.js';

const defaultShape = number().finite();

/**
 * Creates the shape of a 64-bit float, which is any finite number.
 *
 * Shortcut for:
 * ```
 * d.number().finite()
 * ```
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function float64(options?: IssueOptions | Message): NumberShape {
  return options === undefined ? defaultShape : number(options).finite(options);
}
