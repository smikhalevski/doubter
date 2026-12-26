import type { AnyShape } from '../shape/Shape.ts';
import { Shape } from '../shape/Shape.ts';
import type { Message, OperationCallback, RefineOptions, RefinePredicate } from '../types.ts';

const defaultShape = new Shape();

/**
 * Creates the unconstrained shape.
 *
 * You can specify compile-time type to enhance type inference.
 *
 * This provides _no runtime type-safety_!
 *
 * @template TValue The input and the output value.
 * @group DSL
 */
export function any<TValue = any>(): Shape<TValue>;

/**
 * Creates the shape that is constrained with a
 * [narrowing predicate](https://www.typescriptlang.org/docs/handbook/2/narrowing.html).
 *
 * @param cb The type predicate that returns `true` if value conforms the required type, or `false` otherwise.
 * @param options The issue options or the issue message.
 * @returns The shape with the narrowed output.
 * @template TValue The input and the output value.
 * @group DSL
 */
export function any<TValue>(cb: RefinePredicate<any, TValue>, options?: RefineOptions | Message): Shape<TValue>;

/**
 * Creates the shape that is constrained with a predicate.
 *
 * @param cb The predicate that returns truthy result if value is valid, or returns falsy result otherwise.
 * @param options The issue options or the issue message.
 * @template TValue The input and the output value.
 * @group DSL
 */
export function any<TValue = any>(cb: OperationCallback<unknown>, options?: RefineOptions | Message): Shape<TValue>;

export function any(cb?: OperationCallback<unknown> | null, options?: RefineOptions | Message): AnyShape {
  return cb === null || cb === undefined ? defaultShape : defaultShape.refine(cb, options);
}
