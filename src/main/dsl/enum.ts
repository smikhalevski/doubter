import { EnumShape } from '../shape/EnumShape.ts';
import type { Any, IssueOptions, Message } from '../types.ts';

/**
 * Creates the shape that constrains input with the array of values.
 *
 * @param source The array of values allowed for the input.
 * @param options The issue options or the issue message.
 * @template TValue The union of allowed enum values.
 * @template TValuesArray The array of allowed values.
 * @group DSL
 */
export function enum_<TValue extends Any, TValuesArray extends readonly [TValue, ...TValue[]]>(
  source: TValuesArray,
  options?: IssueOptions | Message
): EnumShape<TValuesArray[number]>;

/**
 * Creates the shape that constrains input with values of
 * [the enum-like object](https://www.typescriptlang.org/docs/handbook/enums.html).
 *
 * @param source The native enum or a mapping object.
 * @param options The issue options or the issue message.
 * @template TValue The union of allowed enum values.
 * @template TValuesRecord The object that maps from the key to an enum value.
 * @group DSL
 */
export function enum_<TValue extends Any, TValuesRecord extends Record<string, TValue>>(
  source: TValuesRecord,
  options?: IssueOptions | Message
): EnumShape<TValuesRecord[keyof TValuesRecord]>;

export function enum_(source: any[] | Record<string, any>, options?: IssueOptions | Message): EnumShape<any> {
  return new EnumShape(source, options);
}
