import { ArrayShape } from '../shape/ArrayShape.ts';
import type { AnyShape } from '../shape/Shape.ts';
import { Shape } from '../shape/Shape.ts';
import type { IssueOptions, Message } from '../types.ts';

/**
 * Creates the tuple shape.
 *
 * @param headShapes The array of tuple element shapes.
 * @param options The issue options or the issue message.
 * @template THeadShapes The head tuple elements.
 * @group DSL
 */
export function tuple<THeadShapes extends readonly [AnyShape, ...AnyShape[]]>(
  headShapes: THeadShapes,
  options?: IssueOptions | Message
): ArrayShape<THeadShapes, null>;

/**
 * Creates the tuple shape with rest elements.
 *
 * @param headShapes The array of tuple element shapes.
 * @param restShape The shape of rest elements.
 * @param options The issue options or the issue message.
 * @template THeadShapes The head tuple elements.
 * @template TRestShape The rest tuple elements.
 * @group DSL
 */
export function tuple<THeadShapes extends readonly [AnyShape, ...AnyShape[]], TRestShape extends AnyShape | null>(
  headShapes: THeadShapes,
  restShape: TRestShape,
  options?: IssueOptions | Message
): ArrayShape<THeadShapes, TRestShape>;

export function tuple(
  headShapes: [AnyShape, ...AnyShape[]],
  restShape?: AnyShape | IssueOptions | Message | null,
  options?: IssueOptions | Message
): ArrayShape<[AnyShape, ...AnyShape[]], AnyShape | null> {
  if (restShape === null || restShape === undefined || restShape instanceof Shape) {
    return new ArrayShape(headShapes, restShape || null, options);
  }

  return new ArrayShape(headShapes, null, restShape);
}
