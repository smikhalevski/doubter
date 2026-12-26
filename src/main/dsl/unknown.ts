import type { Shape } from '../shape/Shape.ts';
import { any } from './any.ts';

/**
 * Creates the unconstrained shape with unknown value.
 *
 * @group DSL
 */
export function unknown(): Shape<unknown> {
  return any();
}
