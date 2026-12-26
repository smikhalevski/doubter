import { expectTypeOf, test } from 'vitest';
import { DateShape, Shape } from '../../main/index.js';

test('DateShape', () => {
  expectTypeOf(new DateShape()['$inferInput']).toEqualTypeOf<Date>();

  expectTypeOf(new DateShape()['$inferOutput']).toEqualTypeOf<Date>();

  expectTypeOf(new DateShape()).toExtend<Shape<Date>>();
});

test('coerce', () => {
  expectTypeOf(new DateShape().coerce()).toEqualTypeOf<DateShape>();
});
