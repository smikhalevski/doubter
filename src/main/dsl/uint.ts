import '../plugin/number-essentials.ts';
import type { NumberShape } from '../shape/NumberShape.ts';
import type { IssueOptions, Message } from '../types.ts';
import { int } from './int.ts';

const defaultShape = int().nonNegative();

/**
 * Creates the unsigned integer number shape.
 *
 * Shortcut for:
 * ```
 * d.number().int().nonNegative()
 * ```
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function uint(options?: IssueOptions | Message): NumberShape {
  return options === undefined ? defaultShape : int(options).nonNegative(options);
}
