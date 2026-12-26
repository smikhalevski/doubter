import { expectTypeOf, test } from 'vitest';
import type { AllowShape, AnyShape, ReadonlyShape, Shape } from '../../main/index.ts';
import { BooleanShape, EnumShape, NumberShape, ObjectShape, RecordShape, StringShape } from '../../main/index.ts';

const recordShape = new RecordShape(new StringShape(), new NumberShape());

test('RecordShape', () => {
  expectTypeOf(recordShape).toEqualTypeOf<RecordShape<StringShape, NumberShape>>();

  expectTypeOf(recordShape['$inferInput']).toEqualTypeOf<Record<string, number>>();

  expectTypeOf(recordShape['$inferOutput']).toEqualTypeOf<Record<string, number>>();

  expectTypeOf(recordShape.keyShape).toEqualTypeOf<StringShape>();

  expectTypeOf(recordShape.valueShape).toEqualTypeOf<NumberShape>();

  expectTypeOf(new RecordShape(new StringShape(), new BooleanShape().optional())['$inferOutput']).toEqualTypeOf<
    Record<string, boolean | undefined>
  >();
});

test('keys are inferred from the key shape', () => {
  const enumKeyShape = new RecordShape(new EnumShape<'aaa' | 'bbb'>(['aaa', 'bbb']), new NumberShape());

  expectTypeOf(enumKeyShape['$inferInput']).toEqualTypeOf<Record<'aaa' | 'bbb', number>>();

  expectTypeOf(enumKeyShape['$inferOutput']).toEqualTypeOf<{ aaa: number; bbb: number }>();

  const convertedKeyShape = new RecordShape(
    new StringShape().convert((): 'bbb' => 'bbb'),
    new NumberShape().convert(String)
  );

  expectTypeOf(convertedKeyShape['$inferInput']).toEqualTypeOf<Record<string, number>>();

  expectTypeOf(convertedKeyShape['$inferOutput']).toEqualTypeOf<{ bbb: string }>();

  // Any string key
  expectTypeOf<RecordShape<Shape<string>, NumberShape>['$inferInput']>().toEqualTypeOf<Record<string, number>>();

  expectTypeOf<RecordShape<Shape<string>, NumberShape>['keyShape']>().toEqualTypeOf<Shape<string>>();
});

test('deepPartial', () => {
  expectTypeOf(recordShape.deepPartial()).toEqualTypeOf<RecordShape<StringShape, AllowShape<NumberShape, undefined>>>();

  expectTypeOf(recordShape.deepPartial()['$inferOutput']).toEqualTypeOf<Record<string, number | undefined>>();

  expectTypeOf(
    new RecordShape(new StringShape(), new ObjectShape({ aaa: new StringShape() }, null)).deepPartial()['$inferOutput']
  ).toEqualTypeOf<Record<string, { aaa?: string } | undefined>>();
});

test('readonly', () => {
  expectTypeOf(recordShape.readonly()).toEqualTypeOf<ReadonlyShape<RecordShape<StringShape, NumberShape>>>();
});

test('a record shape is assignable to a record shape of wider shapes', () => {
  expectTypeOf(recordShape).toExtend<RecordShape<Shape<string, PropertyKey>, AnyShape>>();

  expectTypeOf(recordShape).toExtend<RecordShape<Shape<string>, Shape<number>>>();

  expectTypeOf(recordShape).toExtend<Shape<Record<string, number>>>();

  expectTypeOf(recordShape).not.toExtend<RecordShape<StringShape, StringShape>>();
});
