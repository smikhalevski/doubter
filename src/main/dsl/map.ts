import { MapShape } from '../shape/MapShape.ts';
import type { AnyShape } from '../shape/Shape.ts';
import type { IssueOptions, Message } from '../types.ts';

/**
 * Creates the {@link Map} instance shape.
 *
 * @param keyShape The key shape.
 * @param valueShape The value shape.
 * @param options The issue options or the issue message.
 * @template TKeyShape The key shape.
 * @template TValueShape The value shape.
 * @group DSL
 */
export function map<TKeyShape extends AnyShape, TValueShape extends AnyShape>(
  keyShape: TKeyShape,
  valueShape: TValueShape,
  options?: IssueOptions | Message
): MapShape<TKeyShape, TValueShape> {
  return new MapShape(keyShape, valueShape, options);
}
