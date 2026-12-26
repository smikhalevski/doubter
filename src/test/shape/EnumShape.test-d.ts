import { expectTypeOf, test } from 'vitest';
import type { AnyShape, Shape } from '../../main/index.ts';
import { EnumShape } from '../../main/index.ts';

test('EnumShape', () => {
  const enumShape = new EnumShape<111 | 'aaa'>([111, 'aaa']);

  expectTypeOf(enumShape['$inferInput']).toEqualTypeOf<111 | 'aaa'>();

  expectTypeOf(enumShape['$inferOutput']).toEqualTypeOf<111 | 'aaa'>();

  expectTypeOf(enumShape.values).toEqualTypeOf<ReadonlyArray<111 | 'aaa'>>();

  expectTypeOf(enumShape.source).toEqualTypeOf<ReadonlyArray<111 | 'aaa'> | Record<string, 111 | 'aaa'>>();
});

test('values are inferred from the source', () => {
  expectTypeOf(new EnumShape([111, 'aaa'] as const)).toEqualTypeOf<EnumShape<111 | 'aaa'>>();

  expectTypeOf(new EnumShape({ AAA: 'aaa', BBB: 'bbb' } as const)).toEqualTypeOf<EnumShape<'aaa' | 'bbb'>>();
});

test('coerce', () => {
  expectTypeOf(new EnumShape<111 | 'aaa'>([111, 'aaa']).coerce()).toEqualTypeOf<EnumShape<111 | 'aaa'>>();
});

test('an enum shape is assignable to an enum shape of wider values', () => {
  expectTypeOf<EnumShape<'aaa'>>().toExtend<EnumShape<'aaa' | 'bbb'>>();

  expectTypeOf<EnumShape<'aaa'>>().toExtend<EnumShape<string>>();

  expectTypeOf<EnumShape<'aaa'>>().toExtend<Shape<string>>();

  expectTypeOf<EnumShape<'aaa'>>().toExtend<AnyShape>();

  expectTypeOf<EnumShape<string>>().not.toExtend<EnumShape<'aaa'>>();
});
