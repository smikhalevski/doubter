import { expectTypeOf, test } from 'vitest';
import type { Shape } from '../../main/index.ts';
import { DateShape } from '../../main/index.ts';

test('DateShape', () => {
  expectTypeOf(new DateShape()['$inferInput']).toEqualTypeOf<Date>();

  expectTypeOf(new DateShape()['$inferOutput']).toEqualTypeOf<Date>();

  expectTypeOf(new DateShape()).toExtend<Shape<Date>>();
});

test('coerce', () => {
  expectTypeOf(new DateShape().coerce()).toEqualTypeOf<DateShape>();
});
