import { ConstShape } from '../shape/ConstShape.ts';
import type { Any, IssueOptions, Message } from '../types.ts';

/**
 * Creates the constant value shape.
 *
 * @param value The value to which the input must be strictly equal.
 * @param options The issue options or the issue message.
 * @template TValue The expected value.
 * @group DSL
 */
export function const_<TValue extends Any>(value: TValue, options?: IssueOptions | Message): ConstShape<TValue> {
  return new ConstShape(value, options);
}
