import { expectTypeOf, test } from 'vitest';
import type { Shape } from '../../main/index.ts';
import { BooleanShape } from '../../main/index.ts';

test('BooleanShape', () => {
  expectTypeOf(new BooleanShape()['$inferInput']).toEqualTypeOf<boolean>();

  expectTypeOf(new BooleanShape()['$inferOutput']).toEqualTypeOf<boolean>();

  expectTypeOf(new BooleanShape()).toExtend<Shape<boolean>>();
});

test('coerce', () => {
  expectTypeOf(new BooleanShape().coerce()).toEqualTypeOf<BooleanShape>();
});
