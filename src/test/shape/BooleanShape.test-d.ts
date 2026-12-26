import { expectTypeOf, test } from 'vitest';
import { BooleanShape, Shape } from '../../main/index.js';

test('BooleanShape', () => {
  expectTypeOf(new BooleanShape()['$inferInput']).toEqualTypeOf<boolean>();

  expectTypeOf(new BooleanShape()['$inferOutput']).toEqualTypeOf<boolean>();

  expectTypeOf(new BooleanShape()).toExtend<Shape<boolean>>();
});

test('coerce', () => {
  expectTypeOf(new BooleanShape().coerce()).toEqualTypeOf<BooleanShape>();
});
