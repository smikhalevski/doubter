import { expectTypeOf, test } from 'vitest';
import type { Shape } from '../../main/index.ts';
import { NeverShape } from '../../main/index.ts';

test('NeverShape', () => {
  expectTypeOf(new NeverShape()['$inferInput']).toEqualTypeOf<never>();

  expectTypeOf(new NeverShape()['$inferOutput']).toEqualTypeOf<never>();

  expectTypeOf(new NeverShape()).toExtend<Shape<never>>();
});
