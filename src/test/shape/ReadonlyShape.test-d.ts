import { expectTypeOf, test } from 'vitest';
import type { AnyShape } from '../../main/index.ts';
import {
  ArrayShape,
  BooleanShape,
  MapShape,
  NumberShape,
  ObjectShape,
  ReadonlyShape,
  RecordShape,
  SetShape,
  Shape,
  StringShape,
} from '../../main/index.ts';

const arrayShape = new ArrayShape<[], StringShape>([], new StringShape());

const tupleShape = new ArrayShape<[StringShape, NumberShape], null>([new StringShape(), new NumberShape()], null);

test('an array', () => {
  expectTypeOf(new ReadonlyShape(arrayShape)).toEqualTypeOf<ReadonlyShape<ArrayShape<[], StringShape>>>();

  expectTypeOf(new ReadonlyShape(arrayShape)['$inferInput']).toEqualTypeOf<string[]>();

  expectTypeOf(new ReadonlyShape(arrayShape)['$inferOutput']).toEqualTypeOf<readonly string[]>();

  expectTypeOf(new ReadonlyShape(arrayShape)['$inferOutput']).not.toExtend<string[]>();

  expectTypeOf(arrayShape.readonly()['$inferOutput']).toEqualTypeOf<readonly string[]>();
});

test('a tuple', () => {
  expectTypeOf(tupleShape.readonly()['$inferInput']).toEqualTypeOf<[string, number]>();

  expectTypeOf(tupleShape.readonly()['$inferOutput']).toEqualTypeOf<readonly [string, number]>();

  expectTypeOf(tupleShape.rest(new BooleanShape()).readonly()['$inferOutput']).toEqualTypeOf<
    readonly [string, number, ...boolean[]]
  >();
});

test('an object', () => {
  const objectShape = new ObjectShape({ aaa: new StringShape(), bbb: new NumberShape().optional() }, null);

  expectTypeOf(objectShape.readonly()['$inferInput']).toEqualTypeOf<{ aaa: string; bbb?: number }>();

  expectTypeOf(objectShape.readonly()['$inferOutput']).toEqualTypeOf<{
    readonly aaa: string;
    readonly bbb?: number;
  }>();
});

test('a record', () => {
  const recordShape = new RecordShape(new StringShape(), new NumberShape());

  expectTypeOf(recordShape.readonly()['$inferInput']).toEqualTypeOf<{ [key: string]: number }>();

  expectTypeOf(recordShape.readonly()['$inferOutput']).toEqualTypeOf<{ readonly [key: string]: number }>();
});

test('a map', () => {
  const mapShape = new MapShape(new StringShape(), new NumberShape());

  expectTypeOf(mapShape.readonly()['$inferInput']).toEqualTypeOf<Map<string, number>>();

  expectTypeOf(mapShape.readonly()['$inferOutput']).toEqualTypeOf<ReadonlyMap<string, number>>();

  expectTypeOf(mapShape.readonly()['$inferOutput']).not.toExtend<Map<string, number>>();
});

test('a set', () => {
  const setShape = new SetShape(new StringShape());

  expectTypeOf(setShape.readonly()['$inferInput']).toEqualTypeOf<Set<string>>();

  expectTypeOf(setShape.readonly()['$inferOutput']).toEqualTypeOf<ReadonlySet<string>>();

  expectTypeOf(setShape.readonly()['$inferOutput']).not.toExtend<Set<string>>();
});

test('other outputs', () => {
  // Each member of a union is readonly
  expectTypeOf(new ReadonlyShape(arrayShape.nullable())['$inferOutput']).toEqualTypeOf<readonly string[] | null>();

  expectTypeOf(new ReadonlyShape(new Shape<string[] | Set<number>>())['$inferOutput']).toEqualTypeOf<
    readonly string[] | ReadonlySet<number>
  >();

  // A primitive is returned as is
  expectTypeOf(new ReadonlyShape(new StringShape())['$inferOutput']).toEqualTypeOf<string>();

  expectTypeOf(new ReadonlyShape(new Shape())['$inferOutput']).toEqualTypeOf<any>();

  expectTypeOf(new ReadonlyShape(new Shape<unknown>())['$inferOutput']).toEqualTypeOf<unknown>();

  // Only the output is readonly
  expectTypeOf(new ReadonlyShape(new Shape<string[], number[]>())['$inferInput']).toEqualTypeOf<string[]>();

  expectTypeOf(new ReadonlyShape(new Shape<string[], number[]>())['$inferOutput']).toEqualTypeOf<readonly number[]>();
});

test('a readonly shape is assignable to a readonly shape of a wider shape', () => {
  expectTypeOf(arrayShape.readonly()).toExtend<ReadonlyShape<AnyShape>>();

  expectTypeOf(arrayShape.readonly()).toExtend<ReadonlyShape<Shape<string[]>>>();

  expectTypeOf(arrayShape.readonly()).toExtend<Shape<string[], readonly string[]>>();

  expectTypeOf(arrayShape.readonly()).not.toExtend<ReadonlyShape<Shape<number[]>>>();
});
