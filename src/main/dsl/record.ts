import { anyKeyShape, RecordShape } from '../shape/RecordShape.ts';
import type { AnyShape } from '../shape/Shape.ts';
import { Shape } from '../shape/Shape.ts';
import type { IssueOptions, Message } from '../types.ts';

/**
 * Creates the shape that describes an object with string keys and values that conform the given shape.
 *
 * @param valueShape The shape of record values.
 * @param options The issue options or the issue message.
 * @template TValueShape The shape of record values.
 * @group DSL
 */
export function record<TValueShape extends AnyShape>(
  valueShape: TValueShape,
  options?: IssueOptions | Message
): RecordShape<Shape<string>, TValueShape>;

/**
 * Creates the shape that describes an object with keys and values that conform the given shapes.
 *
 * @param keyShape The shape of record keys.
 * @param valueShape The shape of record values.
 * @param options The issue options or the issue message.
 * @template TKeyShape The shape of record keys.
 * @template TValueShape The shape of record values.
 * @group DSL
 */
export function record<TKeyShape extends Shape<string, PropertyKey>, TValueShape extends AnyShape>(
  keyShape: TKeyShape,
  valueShape: TValueShape,
  options?: IssueOptions | Message
): RecordShape<TKeyShape, TValueShape>;

export function record(
  keyShape: AnyShape,
  valueShape?: AnyShape | IssueOptions | Message,
  options?: IssueOptions | Message
) {
  if (valueShape instanceof Shape) {
    return new RecordShape(keyShape, valueShape, options);
  }

  return new RecordShape(anyKeyShape, keyShape, options);
}
