import '../plugin/number-essentials.ts';
import type { NumberShape } from '../shape/NumberShape.ts';
import type { IssueOptions, Message } from '../types.ts';
import { number } from './number.ts';

const defaultShape = number().int();

/**
 * Creates the integer number shape.
 *
 * Shortcut for:
 * ```
 * d.number().int()
 * ```
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function int(options?: IssueOptions | Message): NumberShape {
  return options === undefined ? defaultShape : number(options).int(options);
}
