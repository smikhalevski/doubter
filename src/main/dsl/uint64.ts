import '../plugin/bigint-essentials.ts';
import type { BigIntShape } from '../shape/BigIntShape.ts';
import type { IssueOptions, Message } from '../types.ts';
import { bigint } from './bigint.ts';

const MIN_VALUE = 0n;
const MAX_VALUE = 0xffffffffffffffffn;

const defaultShape = bigint().between(MIN_VALUE, MAX_VALUE);

/**
 * Creates the shape of a 64-bit unsigned integer that is represented as a bigint.
 *
 * Shortcut for:
 * ```
 * d.bigint().between(0n, 0xffffffffffffffffn)
 * ```
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function uint64(options?: IssueOptions | Message): BigIntShape {
  return options === undefined ? defaultShape : bigint(options).between(MIN_VALUE, MAX_VALUE, options);
}
