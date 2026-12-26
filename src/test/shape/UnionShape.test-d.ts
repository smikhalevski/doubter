import { expectTypeOf, test } from 'vitest';
import type { AnyShape } from '../../main/index.ts';
import {
  ArrayShape,
  BooleanShape,
  NeverShape,
  NumberShape,
  ObjectShape,
  Shape,
  StringShape,
  UnionShape,
} from '../../main/index.ts';

test('UnionShape', () => {
  const unionShape = new UnionShape([new StringShape(), new NumberShape(), new BooleanShape()]);

  expectTypeOf(unionShape['$inferInput']).toEqualTypeOf<string | number | boolean>();

  expectTypeOf(unionShape['$inferOutput']).toEqualTypeOf<string | number | boolean>();

  expectTypeOf(unionShape.shapes[0]).toEqualTypeOf<StringShape | NumberShape | BooleanShape>();

  expectTypeOf<UnionShape<[StringShape, NumberShape]>['$inferOutput']>().toEqualTypeOf<string | number>();

  expectTypeOf<UnionShape<readonly [StringShape, NumberShape]>['$inferOutput']>().toEqualTypeOf<string | number>();

  expectTypeOf<UnionShape<[StringShape, NumberShape]>['shapes'][1]>().toEqualTypeOf<NumberShape>();

  expectTypeOf(new UnionShape([new StringShape(), new NumberShape()] as const).shapes[1]).toEqualTypeOf<NumberShape>();

  expectTypeOf<UnionShape<[]>['$inferOutput']>().toEqualTypeOf<never>();
});

test('input and output are inferred from shapes', () => {
  const unionShape = new UnionShape([new StringShape().convert(parseFloat), new BooleanShape()]);

  expectTypeOf(unionShape['$inferInput']).toEqualTypeOf<string | boolean>();

  expectTypeOf(unionShape['$inferOutput']).toEqualTypeOf<number | boolean>();

  expectTypeOf(
    new UnionShape([
      new ObjectShape({ key1: new StringShape() }, null),
      new ObjectShape({ key2: new NumberShape() }, null),
    ])['$inferOutput']
  ).toEqualTypeOf<{ key1: string } | { key2: number }>();
});

test('never, any and unknown', () => {
  expectTypeOf(new UnionShape([new StringShape(), new NeverShape()])['$inferOutput']).toEqualTypeOf<string>();

  expectTypeOf(new UnionShape([new StringShape(), new Shape()])['$inferOutput']).toEqualTypeOf<any>();

  expectTypeOf(new UnionShape([new StringShape(), new Shape<unknown>()])['$inferOutput']).toEqualTypeOf<unknown>();
});

test('deepPartial', () => {
  expectTypeOf(
    new UnionShape([
      new ObjectShape({ aaa: new StringShape() }, null),
      new ObjectShape({ bbb: new NumberShape() }, null),
    ]).deepPartial()['$inferOutput']
  ).toEqualTypeOf<{ aaa?: string } | { bbb?: number }>();

  expectTypeOf(
    new UnionShape([
      new ObjectShape({ aaa: new ArrayShape<[], StringShape>([], new StringShape()) }, null),
      new ObjectShape({ bbb: new NumberShape() }, null),
    ]).deepPartial()['$inferOutput']
  ).toEqualTypeOf<{ aaa?: Array<string | undefined> } | { bbb?: number }>();

  expectTypeOf(new UnionShape([new StringShape(), new NumberShape()]).deepPartial()['$inferOutput']).toEqualTypeOf<
    string | number
  >();

  expectTypeOf<
    ReturnType<UnionShape<[ObjectShape<{ aaa: StringShape }, null>, NumberShape]>['deepPartial']>['$inferOutput']
  >().toEqualTypeOf<{ aaa?: string } | number>();
});

test('a union shape is assignable to a wider union shape', () => {
  expectTypeOf<UnionShape<[StringShape, NumberShape]>>().toExtend<UnionShape<readonly AnyShape[]>>();

  expectTypeOf<UnionShape<[StringShape, NumberShape]>>().toExtend<UnionShape<AnyShape[]>>();

  expectTypeOf<UnionShape<[StringShape, NumberShape]>>().toExtend<UnionShape<[Shape<string>, Shape<number>]>>();

  expectTypeOf<UnionShape<[StringShape, NumberShape]>>().toExtend<Shape<string | number>>();

  expectTypeOf<UnionShape<[StringShape, NumberShape]>>().not.toExtend<UnionShape<[StringShape, StringShape]>>();

  expectTypeOf<UnionShape<[StringShape, NumberShape]>>().not.toExtend<Shape<string>>();
});
