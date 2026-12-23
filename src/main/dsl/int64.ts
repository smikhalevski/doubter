import '../plugin/bigint-essentials.js';
import { BigIntShape } from '../shape/BigIntShape.js';
import { IssueOptions, Message } from '../types.js';
import { bigint } from './bigint.js';

const MIN_VALUE = -0x8000000000000000n;
const MAX_VALUE = 0x7fffffffffffffffn;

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
