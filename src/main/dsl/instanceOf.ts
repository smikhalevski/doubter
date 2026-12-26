import { InstanceShape } from '../shape/InstanceShape.ts';
import type { IssueOptions, Message } from '../types.ts';

const defaultShapeCache = new WeakMap<Function, InstanceShape<any>>();

/**
 * Creates the class instance shape.
 *
 * @param ctor The instance constructor.
 * @param options The issue options or the issue message.
 * @template TCtor The instance constructor.
 * @group DSL
 */
export function instanceOf<TCtor extends abstract new (...args: any) => any>(
  ctor: TCtor,
  options?: IssueOptions | Message
): InstanceShape<TCtor> {
  if (options !== undefined) {
    return new InstanceShape(ctor, options);
  }

  let defaultShape = defaultShapeCache.get(ctor);

  if (defaultShape !== undefined) {
    return defaultShape;
  }

  defaultShape = new InstanceShape(ctor);

  defaultShapeCache.set(ctor, defaultShape);

  return defaultShape;
}
