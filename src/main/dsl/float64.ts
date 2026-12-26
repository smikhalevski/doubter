import '../plugin/number-essentials.ts';
import type { NumberShape } from '../shape/NumberShape.ts';
import type { IssueOptions, Message } from '../types.ts';
import { number } from './number.ts';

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
