import { expectTypeOf, test } from 'vitest';
import { NeverShape, Shape } from '../../main/index.js';

test('NeverShape', () => {
  expectTypeOf(new NeverShape()['$inferInput']).toEqualTypeOf<never>();

  expectTypeOf(new NeverShape()['$inferOutput']).toEqualTypeOf<never>();

  expectTypeOf(new NeverShape()).toExtend<Shape<never>>();
});
