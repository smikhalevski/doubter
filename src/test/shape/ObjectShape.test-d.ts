import { expectTypeOf, test } from 'vitest';
import type { AllowShape, AnyShape, DenyShape, EnumShape, ReadonlyShape } from '../../main/index.ts';
import {
  ArrayShape,
  BooleanShape,
  ConstShape,
  NumberShape,
  ObjectShape,
  Shape,
  StringShape,
} from '../../main/index.ts';

const objectShape = new ObjectShape({ aaa: new StringShape(), bbb: new NumberShape() }, null);

const keys = ['aaa'] as const;

test('ObjectShape', () => {
  expectTypeOf(objectShape).toEqualTypeOf<ObjectShape<{ aaa: StringShape; bbb: NumberShape }, null>>();

  expectTypeOf(objectShape['$inferInput']).toEqualTypeOf<{ aaa: string; bbb: number }>();

  expectTypeOf(objectShape['$inferOutput']).toEqualTypeOf<{ aaa: string; bbb: number }>();

  expectTypeOf(objectShape.propShapes).toEqualTypeOf<{ aaa: StringShape; bbb: NumberShape }>();

  expectTypeOf(objectShape.restShape).toEqualTypeOf<null>();

  expectTypeOf(objectShape.keyShape).toEqualTypeOf<EnumShape<'aaa' | 'bbb'>>();

  expectTypeOf(new ObjectShape({}, null)['$inferOutput']).toEqualTypeOf<{}>();
});

test('a property is optional if its shape allows undefined', () => {
  expectTypeOf(new ObjectShape({ aaa: new StringShape().optional() }, null)['$inferInput']).toEqualTypeOf<{
    aaa?: string;
  }>();

  expectTypeOf(new ObjectShape({ aaa: new StringShape().optional() }, null)['$inferOutput']).toEqualTypeOf<{
    aaa?: string;
  }>();

  expectTypeOf(new ObjectShape({ aaa: new Shape() }, null)['$inferOutput']).toEqualTypeOf<{ aaa?: any }>();

  expectTypeOf(new ObjectShape({ aaa: new Shape<unknown>() }, null)['$inferOutput']).toEqualTypeOf<{ aaa: unknown }>();

  expectTypeOf(new ObjectShape({ aaa: new StringShape().nullable() }, null)['$inferOutput']).toEqualTypeOf<{
    aaa: string | null;
  }>();

  // The input is optional and the output is required if there is a default value
  expectTypeOf(new ObjectShape({ aaa: new StringShape().optional(111) }, null)['$inferInput']).toEqualTypeOf<{
    aaa?: string;
  }>();

  expectTypeOf(new ObjectShape({ aaa: new StringShape().optional(111) }, null)['$inferOutput']).toEqualTypeOf<{
    aaa: string | 111;
  }>();
});

test('input and output are inferred from property shapes', () => {
  const shape = new ObjectShape({ aaa: new StringShape().convert(parseFloat) }, null);

  expectTypeOf(shape['$inferInput']).toEqualTypeOf<{ aaa: string }>();

  expectTypeOf(shape['$inferOutput']).toEqualTypeOf<{ aaa: number }>();

  expectTypeOf(new ObjectShape({ bbb: shape }, null)['$inferInput']).toEqualTypeOf<{ bbb: { aaa: string } }>();

  expectTypeOf(new ObjectShape({ bbb: shape }, null)['$inferOutput']).toEqualTypeOf<{ bbb: { aaa: number } }>();
});

test('rest', () => {
  expectTypeOf(objectShape.rest(new BooleanShape())).toEqualTypeOf<
    ObjectShape<{ aaa: StringShape; bbb: NumberShape }, BooleanShape>
  >();

  expectTypeOf(new ObjectShape({ aaa: new StringShape() }, new StringShape())['$inferOutput']).toEqualTypeOf<{
    [key: string]: string;
    aaa: string;
  }>();

  expectTypeOf(new ObjectShape({}, new StringShape().convert(parseFloat))['$inferInput']).toEqualTypeOf<{
    [key: string]: string;
  }>();

  expectTypeOf(new ObjectShape({}, new StringShape().convert(parseFloat))['$inferOutput']).toEqualTypeOf<{
    [key: string]: number;
  }>();

  expectTypeOf(objectShape.rest(new BooleanShape()).rest(null)['$inferOutput']).toEqualTypeOf<{
    aaa: string;
    bbb: number;
  }>();
});

test('extend', () => {
  expectTypeOf(objectShape.extend({ ccc: new BooleanShape() })['$inferOutput']).toEqualTypeOf<{
    aaa: string;
    bbb: number;
    ccc: boolean;
  }>();

  expectTypeOf(objectShape.extend(new ObjectShape({ ccc: new BooleanShape() }, null))['$inferOutput']).toEqualTypeOf<{
    aaa: string;
    bbb: number;
    ccc: boolean;
  }>();

  // A property is overwritten
  expectTypeOf(objectShape.extend({ bbb: new BooleanShape() })['$inferOutput']).toEqualTypeOf<{
    aaa: string;
    bbb: boolean;
  }>();

  expectTypeOf(objectShape.extend({ bbb: new BooleanShape() }).propShapes.bbb).toEqualTypeOf<BooleanShape>();

  // Properties are flattened
  expectTypeOf(objectShape.extend({ bbb: new BooleanShape() }).extend({ ccc: new ConstShape(111) })).toEqualTypeOf<
    ObjectShape<{ aaa: StringShape; bbb: BooleanShape; ccc: ConstShape<number> }, null>
  >();

  // The rest shape of the extended shape is preserved
  expectTypeOf(
    objectShape.rest(new StringShape()).extend(new ObjectShape({ ccc: new BooleanShape() }, new NumberShape()))
      .restShape
  ).toEqualTypeOf<StringShape>();
});

test('extendCompatible', () => {
  expectTypeOf(objectShape.extendCompatible({ ccc: new BooleanShape() })).toEqualTypeOf(
    objectShape.extend({ ccc: new BooleanShape() })
  );

  expectTypeOf(
    objectShape.extendCompatible(new ObjectShape({ ccc: new BooleanShape() }, null))['$inferOutput']
  ).toEqualTypeOf<{
    aaa: string;
    bbb: number;
    ccc: boolean;
  }>();

  // A property can have the name of an object shape member
  expectTypeOf(objectShape.extendCompatible({ propShapes: new BooleanShape() })['$inferOutput']).toEqualTypeOf<{
    aaa: string;
    bbb: number;
    propShapes: boolean;
  }>();

  // A property is overwritten if the new output is narrower
  expectTypeOf(objectShape.extendCompatible({ aaa: new ConstShape<'xxx'>('xxx') })['$inferOutput']).toEqualTypeOf<{
    aaa: 'xxx';
    bbb: number;
  }>();

  // The input is arbitrary
  expectTypeOf(objectShape.extendCompatible({ aaa: new NumberShape().convert(String) })['$inferInput']).toEqualTypeOf<{
    aaa: number;
    bbb: number;
  }>();

  // An optional property can become required, but not the other way around
  expectTypeOf(objectShape.partial().extendCompatible({ aaa: new StringShape() })['$inferOutput']).toEqualTypeOf<{
    aaa: string;
    bbb?: number;
  }>();

  // @ts-expect-error
  objectShape.extendCompatible({ aaa: new StringShape().optional() });

  // @ts-expect-error
  objectShape.extendCompatible({ aaa: new NumberShape() });

  // @ts-expect-error
  objectShape.extendCompatible(new ObjectShape({ aaa: new NumberShape() }, null));

  // The rest shape of the extended shape is preserved
  expectTypeOf(
    objectShape
      .rest(new StringShape())
      .extendCompatible(new ObjectShape({ ccc: new BooleanShape() }, new NumberShape())).restShape
  ).toEqualTypeOf<StringShape>();
});

test('pick', () => {
  expectTypeOf(objectShape.pick(['aaa'])).toEqualTypeOf<
    ObjectShape<Pick<{ aaa: StringShape; bbb: NumberShape }, 'aaa'>, null>
  >();

  expectTypeOf(objectShape.pick(['aaa'])['$inferOutput']).toEqualTypeOf<{ aaa: string }>();

  expectTypeOf(objectShape.pick(keys)['$inferOutput']).toEqualTypeOf<{ aaa: string }>();

  expectTypeOf(objectShape.pick([])['$inferOutput']).toEqualTypeOf<{}>();

  expectTypeOf(objectShape.pick).parameter(0).toExtend<ReadonlyArray<'aaa' | 'bbb'>>();
});

test('omit', () => {
  expectTypeOf(objectShape.omit(['aaa'])['$inferOutput']).toEqualTypeOf<{ bbb: number }>();

  expectTypeOf(objectShape.omit(keys)['$inferOutput']).toEqualTypeOf<{ bbb: number }>();

  expectTypeOf(objectShape.omit([])['$inferOutput']).toEqualTypeOf<{ aaa: string; bbb: number }>();
});

test('partial', () => {
  expectTypeOf(objectShape.partial()).toEqualTypeOf<
    ObjectShape<{ aaa: AllowShape<StringShape, undefined>; bbb: AllowShape<NumberShape, undefined> }, null>
  >();

  expectTypeOf(objectShape.partial()['$inferInput']).toEqualTypeOf<{ aaa?: string; bbb?: number }>();

  expectTypeOf(objectShape.partial()['$inferOutput']).toEqualTypeOf<{ aaa?: string; bbb?: number }>();

  expectTypeOf(objectShape.partial(keys)['$inferOutput']).toEqualTypeOf<{ aaa?: string; bbb: number }>();

  expectTypeOf(objectShape.partial(['aaa', 'bbb'])['$inferOutput']).toEqualTypeOf<{ aaa?: string; bbb?: number }>();
});

test('required', () => {
  const shape = new ObjectShape({ aaa: new StringShape().optional(), bbb: new NumberShape().optional() }, null);

  expectTypeOf(objectShape.required()).toEqualTypeOf<
    ObjectShape<{ aaa: DenyShape<StringShape, undefined>; bbb: DenyShape<NumberShape, undefined> }, null>
  >();

  expectTypeOf(shape.required()['$inferInput']).toEqualTypeOf<{ aaa: string; bbb: number }>();

  expectTypeOf(shape.required()['$inferOutput']).toEqualTypeOf<{ aaa: string; bbb: number }>();

  expectTypeOf(shape.required(keys)['$inferOutput']).toEqualTypeOf<{ aaa: string; bbb?: number }>();
});

test('deepPartial', () => {
  expectTypeOf(objectShape.deepPartial()['$inferOutput']).toEqualTypeOf<{ aaa?: string; bbb?: number }>();

  expectTypeOf(new ObjectShape({ aaa: objectShape }, null).deepPartial()['$inferOutput']).toEqualTypeOf<{
    aaa?: { aaa?: string; bbb?: number };
  }>();

  expectTypeOf(
    new ObjectShape({ aaa: new StringShape().convert(parseFloat) }, null).deepPartial()['$inferInput']
  ).toEqualTypeOf<{ aaa?: string }>();

  expectTypeOf(
    new ObjectShape({ aaa: new StringShape().convert(parseFloat) }, null).deepPartial()['$inferOutput']
  ).toEqualTypeOf<{ aaa?: number }>();

  expectTypeOf(
    new ObjectShape(
      { aaa: new StringShape(), bbb: new ArrayShape<[], NumberShape>([], new NumberShape()) },
      null
    ).deepPartial()['$inferOutput']
  ).toEqualTypeOf<{ aaa?: string; bbb?: Array<number | undefined> }>();

  // The rest shape is deep partial
  expectTypeOf(new ObjectShape({}, objectShape).deepPartial()['$inferOutput']).toEqualTypeOf<{
    [key: string]: { aaa?: string; bbb?: number } | undefined;
  }>();

  expectTypeOf<ReturnType<ObjectShape<{}, any>['deepPartial']>>().toEqualTypeOf<ObjectShape<{}, any>>();
});

test('keys mode', () => {
  const shape = objectShape.rest(new BooleanShape());

  expectTypeOf(shape.exact()).toEqualTypeOf<ObjectShape<{ aaa: StringShape; bbb: NumberShape }, null>>();

  expectTypeOf(shape.strip()).toEqualTypeOf<ObjectShape<{ aaa: StringShape; bbb: NumberShape }, null>>();

  expectTypeOf(shape.preserve()).toEqualTypeOf<ObjectShape<{ aaa: StringShape; bbb: NumberShape }, null>>();
});

test('readonly', () => {
  expectTypeOf(objectShape.readonly()).toEqualTypeOf<
    ReadonlyShape<ObjectShape<{ aaa: StringShape; bbb: NumberShape }, null>>
  >();
});

test('an object shape is assignable to a wider object shape', () => {
  expectTypeOf(objectShape).toExtend<ObjectShape<Record<string, AnyShape>, AnyShape | null>>();

  expectTypeOf(objectShape).toExtend<ObjectShape<Record<string, AnyShape>, null>>();

  expectTypeOf(objectShape).toExtend<ObjectShape<any, any>>();

  expectTypeOf(objectShape.rest(new StringShape())).toExtend<ObjectShape<Record<string, AnyShape>, AnyShape | null>>();

  expectTypeOf(objectShape.rest(new StringShape())).not.toExtend<ObjectShape<Record<string, AnyShape>, null>>();

  expectTypeOf(objectShape).not.toExtend<ObjectShape<{ aaa: NumberShape; bbb: NumberShape }, null>>();
});
