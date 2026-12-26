import { expectTypeOf, test } from 'vitest';
import type { AllowShape, AnyShape, ReadonlyShape, Shape } from '../../main/index.ts';
import { ConstShape, NumberShape, ObjectShape, SetShape, StringShape, UnionShape } from '../../main/index.ts';

const setShape = new SetShape(new StringShape());

test('SetShape', () => {
  expectTypeOf(setShape).toEqualTypeOf<SetShape<StringShape>>();

  expectTypeOf(setShape['$inferInput']).toEqualTypeOf<Set<string>>();

  expectTypeOf(setShape['$inferOutput']).toEqualTypeOf<Set<string>>();

  expectTypeOf(setShape.valueShape).toEqualTypeOf<StringShape>();

  expectTypeOf(new SetShape(new ConstShape<111>(111))['$inferOutput']).toEqualTypeOf<Set<111>>();

  expectTypeOf(new SetShape(new UnionShape([new StringShape(), new NumberShape()]))['$inferOutput']).toEqualTypeOf<
    Set<string | number>
  >();
});

test('input and output are inferred from the value shape', () => {
  const shape = new SetShape(new StringShape().convert(parseFloat));

  expectTypeOf(shape['$inferInput']).toEqualTypeOf<Set<string>>();

  expectTypeOf(shape['$inferOutput']).toEqualTypeOf<Set<number>>();
});

test('coerce', () => {
  expectTypeOf(setShape.coerce()).toEqualTypeOf<SetShape<StringShape>>();
});

test('deepPartial', () => {
  expectTypeOf(setShape.deepPartial()).toEqualTypeOf<SetShape<AllowShape<StringShape, undefined>>>();

  expectTypeOf(setShape.deepPartial()['$inferOutput']).toEqualTypeOf<Set<string | undefined>>();

  expectTypeOf(
    new SetShape(new ObjectShape({ aaa: new StringShape() }, null)).deepPartial()['$inferOutput']
  ).toEqualTypeOf<Set<{ aaa?: string } | undefined>>();
});

test('readonly', () => {
  expectTypeOf(setShape.readonly()).toEqualTypeOf<ReadonlyShape<SetShape<StringShape>>>();
});

test('a set shape is assignable to a set shape of a wider shape', () => {
  expectTypeOf(setShape).toExtend<SetShape<AnyShape>>();

  expectTypeOf(setShape).toExtend<SetShape<Shape<string>>>();

  expectTypeOf(setShape).toExtend<Shape<Set<string>>>();

  expectTypeOf(setShape).not.toExtend<SetShape<NumberShape>>();
});
