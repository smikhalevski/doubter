import { expectTypeOf, test } from 'vitest';
import { StringShape, Shape } from '../../main/index.js';

test('StringShape', () => {
  expectTypeOf(new StringShape()['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(new StringShape()['$inferOutput']).toEqualTypeOf<string>();

  expectTypeOf(new StringShape()).toExtend<Shape<string>>();
});

test('coerce', () => {
  expectTypeOf(new StringShape().coerce()).toEqualTypeOf<StringShape>();
});
