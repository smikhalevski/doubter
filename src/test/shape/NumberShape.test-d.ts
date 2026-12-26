import { expectTypeOf, test } from 'vitest';
import { AllowShape, NumberShape, ReplaceShape } from '../../main/index.js';

const numberShape = new NumberShape();

test('NumberShape', () => {
  expectTypeOf(numberShape['$inferInput']).toEqualTypeOf<number>();

  expectTypeOf(numberShape['$inferOutput']).toEqualTypeOf<number>();
});

test('coerce', () => {
  expectTypeOf(numberShape.coerce()).toEqualTypeOf<NumberShape>();
});

test('nan', () => {
  expectTypeOf(numberShape.nan()).toEqualTypeOf<AllowShape<NumberShape, number>>();

  expectTypeOf(numberShape.nan()['$inferInput']).toEqualTypeOf<number>();

  expectTypeOf(numberShape.nan()['$inferOutput']).toEqualTypeOf<number>();

  expectTypeOf(numberShape.nan(111)).toEqualTypeOf<ReplaceShape<NumberShape, number, 111>>();

  expectTypeOf(numberShape.nan(111)['$inferInput']).toEqualTypeOf<number>();

  expectTypeOf(numberShape.nan(111)['$inferOutput']).toEqualTypeOf<number>();

  expectTypeOf(numberShape.nan('aaa')['$inferInput']).toEqualTypeOf<number>();

  expectTypeOf(numberShape.nan('aaa')['$inferOutput']).toEqualTypeOf<number | 'aaa'>();
});
