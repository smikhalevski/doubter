import '../plugin/bigint-essentials.ts';
import type { BigIntShape } from '../shape/BigIntShape.ts';
import type { IssueOptions, Message } from '../types.ts';
import { bigint } from './bigint.ts';

const MAX_VALUE = 0x7fffffffffffffffn;
const MIN_VALUE = -MAX_VALUE - 1n;

const defaultShape = bigint().between(MIN_VALUE, MAX_VALUE);

/**
 * Creates the shape of a 64-bit signed integer that is represented as a bigint.
 *
 * Shortcut for:
 * ```
 * d.bigint().between(-0x8000000000000000n, 0x7fffffffffffffffn)
 * ```
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function int64(options?: IssueOptions | Message): BigIntShape {
  return options === undefined ? defaultShape : bigint(options).between(MIN_VALUE, MAX_VALUE, options);
}
