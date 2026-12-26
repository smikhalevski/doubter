import { expectTypeOf, test } from 'vitest';
import type { AnyShape, BooleanShape, NeverShape, Shape, UnionShape } from '../../main/index.ts';
import { ArrayShape, IntersectionShape, NumberShape, ObjectShape, StringShape } from '../../main/index.ts';

const objectShape1 = new ObjectShape({ key1: new StringShape() }, null);

const objectShape2 = new ObjectShape({ key2: new NumberShape() }, null);

test('IntersectionShape', () => {
  const intersectionShape = new IntersectionShape([objectShape1, objectShape2] as const);

  expectTypeOf(intersectionShape['$inferInput']).toEqualTypeOf<{ key1: string } & { key2: number }>();

  expectTypeOf(intersectionShape['$inferOutput']).toEqualTypeOf<{ key1: string } & { key2: number }>();

  expectTypeOf(intersectionShape.shapes[1]).toEqualTypeOf<ObjectShape<{ key2: NumberShape }, null>>();

  expectTypeOf<IntersectionShape<[StringShape, StringShape]>['$inferOutput']>().toEqualTypeOf<string>();

  expectTypeOf<IntersectionShape<[StringShape, NumberShape]>['$inferOutput']>().toEqualTypeOf<never>();

  expectTypeOf<IntersectionShape<Array<StringShape | BooleanShape>>['$inferOutput']>().toEqualTypeOf<never>();

  // No shapes
  expectTypeOf<IntersectionShape<[]>['$inferInput']>().toEqualTypeOf<unknown>();

  expectTypeOf<IntersectionShape<[]>['$inferOutput']>().toEqualTypeOf<unknown>();
});

test('input and output are inferred from shapes', () => {
  const intersectionShape = new IntersectionShape([
    new ObjectShape({ key1: new StringShape().convert(parseFloat) }, null),
    objectShape2,
  ] as const);

  expectTypeOf(intersectionShape['$inferInput']).toEqualTypeOf<{ key1: string } & { key2: number }>();

  expectTypeOf(intersectionShape['$inferOutput']).toEqualTypeOf<{ key1: number } & { key2: number }>();
});

test('an intersection of unions', () => {
  type StringOrNumberShape = UnionShape<[StringShape, NumberShape]>;

  expectTypeOf<IntersectionShape<[StringOrNumberShape, StringShape]>['$inferOutput']>().toEqualTypeOf<string>();

  expectTypeOf<
    IntersectionShape<[UnionShape<[StringShape, NumberShape, BooleanShape]>, StringOrNumberShape]>['$inferOutput']
  >().toEqualTypeOf<string | number>();

  expectTypeOf<
    IntersectionShape<[UnionShape<[StringShape, NeverShape]>, NumberShape]>['$inferOutput']
  >().toEqualTypeOf<never>();
});

test('never and any', () => {
  expectTypeOf<IntersectionShape<[Shape, StringShape]>['$inferOutput']>().toEqualTypeOf<any>();

  expectTypeOf<IntersectionShape<[NeverShape, StringShape]>['$inferOutput']>().toEqualTypeOf<never>();

  expectTypeOf<IntersectionShape<[NeverShape, Shape]>['$inferOutput']>().toEqualTypeOf<never>();

  expectTypeOf<IntersectionShape<[NeverShape]>['$inferInput']>().toEqualTypeOf<never>();

  expectTypeOf<IntersectionShape<[NeverShape]>['$inferOutput']>().toEqualTypeOf<never>();
});

test('deepPartial', () => {
  expectTypeOf(
    new IntersectionShape([
      new ObjectShape({ aaa: new StringShape() }, null),
      new ObjectShape({ bbb: new NumberShape() }, null),
    ] as const).deepPartial()['$inferOutput']
  ).toEqualTypeOf<{ aaa?: string } & { bbb?: number }>();

  expectTypeOf(
    new IntersectionShape([
      new ObjectShape({ aaa: new ArrayShape<[], StringShape>([], new StringShape()) }, null),
      new ObjectShape({ bbb: new NumberShape() }, null),
    ] as const).deepPartial()['$inferOutput']
  ).toEqualTypeOf<{ aaa?: Array<string | undefined> } & { bbb?: number }>();
});

test('an intersection shape is assignable to a wider intersection shape', () => {
  expectTypeOf<IntersectionShape<[StringShape, StringShape]>>().toExtend<IntersectionShape<readonly AnyShape[]>>();

  expectTypeOf<IntersectionShape<[StringShape, StringShape]>>().toExtend<
    IntersectionShape<[Shape<string>, Shape<string>]>
  >();

  expectTypeOf<IntersectionShape<[StringShape, StringShape]>>().toExtend<Shape<string>>();

  expectTypeOf<IntersectionShape<[StringShape, StringShape]>>().not.toExtend<Shape<number>>();
});
