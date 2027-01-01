import { expectTypeOf, test } from 'vitest';
import type { AllowShape, AnyShape, ReadonlyShape, Shape } from '../../main/index.ts';
import { ArrayShape, BooleanShape, NumberShape, ObjectShape, StringShape } from '../../main/index.ts';

const arrayShape = new ArrayShape<[], StringShape>([], new StringShape());

const tupleShape = new ArrayShape<[StringShape, NumberShape], null>([new StringShape(), new NumberShape()], null);

test('ArrayShape', () => {
  expectTypeOf(arrayShape['$inferInput']).toEqualTypeOf<string[]>();

  expectTypeOf(arrayShape['$inferOutput']).toEqualTypeOf<string[]>();

  expectTypeOf(arrayShape.headShapes).toEqualTypeOf<[]>();

  expectTypeOf(arrayShape.restShape).toEqualTypeOf<StringShape>();

  expectTypeOf<ArrayShape<[], null>['$inferOutput']>().toEqualTypeOf<[]>();

  expectTypeOf<ArrayShape<[], Shape>['$inferOutput']>().toEqualTypeOf<any[]>();

  expectTypeOf<ArrayShape<[], Shape<string, number>>['$inferInput']>().toEqualTypeOf<string[]>();

  expectTypeOf<ArrayShape<[], Shape<string, number>>['$inferOutput']>().toEqualTypeOf<number[]>();
});

test('a tuple', () => {
  expectTypeOf(tupleShape['$inferInput']).toEqualTypeOf<[string, number]>();

  expectTypeOf(tupleShape['$inferOutput']).toEqualTypeOf<[string, number]>();

  expectTypeOf(tupleShape['$inferOutput']).not.toEqualTypeOf<[string, number, ...unknown[]]>();

  expectTypeOf(tupleShape.headShapes[1]).toEqualTypeOf<NumberShape>();

  expectTypeOf(tupleShape.restShape).toEqualTypeOf<null>();

  expectTypeOf<ArrayShape<[StringShape, NumberShape], BooleanShape>['$inferOutput']>().toEqualTypeOf<
    [string, number, ...boolean[]]
  >();

  expectTypeOf<ArrayShape<[Shape<string, number>], Shape<boolean, string>>['$inferInput']>().toEqualTypeOf<
    [string, ...boolean[]]
  >();

  expectTypeOf<ArrayShape<[Shape<string, number>], Shape<boolean, string>>['$inferOutput']>().toEqualTypeOf<
    [number, ...string[]]
  >();

  // The readonly tuple of shapes
  expectTypeOf<ArrayShape<readonly [StringShape, NumberShape], null>['$inferOutput']>().toEqualTypeOf<
    [string, number]
  >();

  expectTypeOf(new ArrayShape([new StringShape(), new NumberShape()] as const, null)['$inferOutput']).toEqualTypeOf<
    [string, number]
  >();
});

test('rest', () => {
  expectTypeOf(tupleShape.rest(new BooleanShape())).toEqualTypeOf<
    ArrayShape<[StringShape, NumberShape], BooleanShape>
  >();

  expectTypeOf(tupleShape.rest(new BooleanShape())['$inferOutput']).toEqualTypeOf<[string, number, ...boolean[]]>();

  expectTypeOf(arrayShape.rest(null)).toEqualTypeOf<ArrayShape<[], null>>();
});

test('coerce', () => {
  expectTypeOf(arrayShape.coerce()).toEqualTypeOf<ArrayShape<[], StringShape>>();

  expectTypeOf(tupleShape.coerce()).toEqualTypeOf<ArrayShape<[StringShape, NumberShape], null>>();
});

test('deepPartial', () => {
  expectTypeOf(arrayShape.deepPartial()).toEqualTypeOf<ArrayShape<[], AllowShape<StringShape, undefined>>>();

  expectTypeOf(arrayShape.deepPartial()['$inferOutput']).toEqualTypeOf<Array<string | undefined>>();

  expectTypeOf(
    new ArrayShape<[], ObjectShape<{ aaa: NumberShape }, null>>(
      [],
      new ObjectShape({ aaa: new NumberShape() }, null)
    ).deepPartial()['$inferOutput']
  ).toEqualTypeOf<Array<{ aaa?: number } | undefined>>();

  expectTypeOf(tupleShape.deepPartial()['$inferOutput']).toEqualTypeOf<[string | undefined, number | undefined]>();

  expectTypeOf(tupleShape.rest(new BooleanShape()).deepPartial()['$inferOutput']).toEqualTypeOf<
    [string | undefined, number | undefined, ...(boolean | undefined)[]]
  >();

  expectTypeOf<ReturnType<ArrayShape<[], any>['deepPartial']>>().toEqualTypeOf<ArrayShape<[], any>>();
});

test('readonly', () => {
  expectTypeOf(arrayShape.readonly()).toEqualTypeOf<ReadonlyShape<ArrayShape<[], StringShape>>>();
});

test('an array shape is assignable to a wider array shape', () => {
  expectTypeOf(arrayShape).toExtend<ArrayShape<readonly AnyShape[], AnyShape | null>>();

  expectTypeOf(tupleShape).toExtend<ArrayShape<readonly AnyShape[], AnyShape | null>>();

  expectTypeOf(tupleShape).toExtend<ArrayShape<[Shape<string>, Shape<number>], null>>();

  expectTypeOf(tupleShape).toExtend<Shape<[string, number]>>();

  expectTypeOf(tupleShape).not.toExtend<ArrayShape<[NumberShape, NumberShape], null>>();

  expectTypeOf(arrayShape).not.toExtend<ArrayShape<[], null>>();
});
