import { anyKeyShape, RecordShape } from '../shape/RecordShape.js';
import { AnyShape, Shape } from '../shape/Shape.js';
import { IssueOptions, Message } from '../types.js';

/**
 * Creates the shape that describes an object with string keys and values that conform the given shape.
 *
 * @param valueShape The shape of record values.
 * @param options The issue options or the issue message.
 * @template ValueShape The shape of record values.
 * @group DSL
 */
export function record<ValueShape extends AnyShape>(
  valueShape: ValueShape,
  options?: IssueOptions | Message
): RecordShape<Shape<string>, ValueShape>;

/**
 * Creates the shape that describes an object with keys and values that conform the given shapes.
 *
 * @param keyShape The shape of record keys.
 * @param valueShape The shape of record values.
 * @param options The issue options or the issue message.
 * @template KeyShape The shape of record keys.
 * @template ValueShape The shape of record values.
 * @group DSL
 */
export function record<KeyShape extends Shape<string, PropertyKey>, ValueShape extends AnyShape>(
  keyShape: KeyShape,
  valueShape: ValueShape,
  options?: IssueOptions | Message
): RecordShape<KeyShape, ValueShape>;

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
