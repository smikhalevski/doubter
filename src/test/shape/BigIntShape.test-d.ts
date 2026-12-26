import { expectTypeOf, test } from 'vitest';
import { BigIntShape, Shape } from '../../main/index.js';

test('BigIntShape', () => {
  expectTypeOf(new BigIntShape()['$inferInput']).toEqualTypeOf<bigint>();

  expectTypeOf(new BigIntShape()['$inferOutput']).toEqualTypeOf<bigint>();

  expectTypeOf(new BigIntShape()).toExtend<Shape<bigint>>();
});

test('coerce', () => {
  expectTypeOf(new BigIntShape().coerce()).toEqualTypeOf<BigIntShape>();
});
