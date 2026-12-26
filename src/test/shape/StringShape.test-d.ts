import { expectTypeOf, test } from 'vitest';
import type { Shape } from '../../main/index.ts';
import { StringShape } from '../../main/index.ts';

test('StringShape', () => {
  expectTypeOf(new StringShape()['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(new StringShape()['$inferOutput']).toEqualTypeOf<string>();

  expectTypeOf(new StringShape()).toExtend<Shape<string>>();
});

test('coerce', () => {
  expectTypeOf(new StringShape().coerce()).toEqualTypeOf<StringShape>();
});
