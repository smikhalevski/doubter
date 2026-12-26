import { expectTypeOf, test } from 'vitest';
import type { AnyShape, Shape } from '../../main/index.ts';
import { ConstShape } from '../../main/index.ts';

test('ConstShape', () => {
  const constShape = new ConstShape<111>(111);

  expectTypeOf(constShape['$inferInput']).toEqualTypeOf<111>();

  expectTypeOf(constShape['$inferOutput']).toEqualTypeOf<111>();

  expectTypeOf(constShape.value).toEqualTypeOf<111>();

  expectTypeOf(new ConstShape(111 as const)).toEqualTypeOf<ConstShape<111>>();

  expectTypeOf(new ConstShape(null)).toEqualTypeOf<ConstShape<null>>();

  expectTypeOf(new ConstShape(undefined)).toEqualTypeOf<ConstShape<undefined>>();
});

test('coerce', () => {
  expectTypeOf(new ConstShape<111>(111).coerce()).toEqualTypeOf<ConstShape<111>>();
});

test('a const shape is assignable to a const shape of a wider value', () => {
  expectTypeOf<ConstShape<'aaa'>>().toExtend<ConstShape<string>>();

  expectTypeOf<ConstShape<'aaa'>>().toExtend<Shape<string>>();

  expectTypeOf<ConstShape<'aaa'>>().toExtend<AnyShape>();

  expectTypeOf<ConstShape<string>>().not.toExtend<ConstShape<'aaa'>>();
});
