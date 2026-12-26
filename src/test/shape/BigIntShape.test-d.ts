import { expectTypeOf, test } from 'vitest';
import type { Shape } from '../../main/index.ts';
import { BigIntShape } from '../../main/index.ts';

test('BigIntShape', () => {
  expectTypeOf(new BigIntShape()['$inferInput']).toEqualTypeOf<bigint>();

  expectTypeOf(new BigIntShape()['$inferOutput']).toEqualTypeOf<bigint>();

  expectTypeOf(new BigIntShape()).toExtend<Shape<bigint>>();
});

test('coerce', () => {
  expectTypeOf(new BigIntShape().coerce()).toEqualTypeOf<BigIntShape>();
});
