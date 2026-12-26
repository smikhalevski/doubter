import { expectTypeOf, test } from 'vitest';
import type { AllowShape, AnyShape, ReadonlyShape, Shape } from '../../main/index.ts';
import { MapShape, NumberShape, ObjectShape, StringShape } from '../../main/index.ts';

const mapShape = new MapShape(new StringShape(), new NumberShape());

test('MapShape', () => {
  expectTypeOf(mapShape).toEqualTypeOf<MapShape<StringShape, NumberShape>>();

  expectTypeOf(mapShape['$inferInput']).toEqualTypeOf<Map<string, number>>();

  expectTypeOf(mapShape['$inferOutput']).toEqualTypeOf<Map<string, number>>();

  expectTypeOf(mapShape.keyShape).toEqualTypeOf<StringShape>();

  expectTypeOf(mapShape.valueShape).toEqualTypeOf<NumberShape>();
});

test('input and output are inferred from key and value shapes', () => {
  const shape = new MapShape(
    new StringShape().convert((): 'bbb' => 'bbb'),
    new NumberShape().convert(String)
  );

  expectTypeOf(shape['$inferInput']).toEqualTypeOf<Map<string, number>>();

  expectTypeOf(shape['$inferOutput']).toEqualTypeOf<Map<'bbb', string>>();
});

test('coerce', () => {
  expectTypeOf(mapShape.coerce()).toEqualTypeOf<MapShape<StringShape, NumberShape>>();
});

test('deepPartial', () => {
  expectTypeOf(mapShape.deepPartial()).toEqualTypeOf<MapShape<StringShape, AllowShape<NumberShape, undefined>>>();

  expectTypeOf(mapShape.deepPartial()['$inferOutput']).toEqualTypeOf<Map<string, number | undefined>>();

  expectTypeOf(
    new MapShape(
      new ObjectShape({ aaa: new StringShape() }, null),
      new ObjectShape({ bbb: new NumberShape() }, null)
    ).deepPartial()['$inferOutput']
  ).toEqualTypeOf<Map<{ aaa?: string }, { bbb?: number } | undefined>>();
});

test('readonly', () => {
  expectTypeOf(mapShape.readonly()).toEqualTypeOf<ReadonlyShape<MapShape<StringShape, NumberShape>>>();
});

test('a map shape is assignable to a map shape of wider shapes', () => {
  expectTypeOf(mapShape).toExtend<MapShape<AnyShape, AnyShape>>();

  expectTypeOf(mapShape).toExtend<MapShape<Shape<string>, Shape<number>>>();

  expectTypeOf(mapShape).toExtend<Shape<Map<string, number>>>();

  expectTypeOf(mapShape).not.toExtend<MapShape<NumberShape, NumberShape>>();
});
