import { expectTypeOf, test } from 'vitest';
import type {
  AllowShape,
  AnyShape,
  BrandShape,
  CatchShape,
  DeepPartialShape,
  DenyShape,
  Err,
  ExcludeShape,
  InferInput,
  InferOutput,
  NeverShape,
  NotShape,
  Ok,
  PipeShape,
  RefineShape,
  ReplaceShape,
} from '../../main/index.ts';
import {
  ArrayShape,
  ConstShape,
  EnumShape,
  NumberShape,
  ObjectShape,
  Shape,
  StringShape,
  UnionShape,
} from '../../main/index.ts';

enum NumberEnum {
  AAA,
  BBB,
}

enum StringEnum {
  AAA = 'aaa',
  BBB = 'bbb',
}

const stringShape = new StringShape();
const numberShape = new NumberShape();
const enumShape = new EnumShape<111 | 222 | 333>([111, 222, 333]);
const objectShape = new ObjectShape({ aaa: new StringShape() }, null);

function isAaa(value: string): value is 'aaa' {
  return value === 'aaa';
}

test('Shape', () => {
  expectTypeOf(new Shape()['$inferInput']).toEqualTypeOf<any>();

  expectTypeOf(new Shape()['$inferOutput']).toEqualTypeOf<any>();

  expectTypeOf(new Shape<string>()['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(new Shape<string>()['$inferOutput']).toEqualTypeOf<string>();

  expectTypeOf(new Shape<string, number>()['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(new Shape<string, number>()['$inferOutput']).toEqualTypeOf<number>();

  expectTypeOf<InferInput<Shape<string, number>>>().toEqualTypeOf<string>();

  expectTypeOf<InferOutput<Shape<string, number>>>().toEqualTypeOf<number>();

  expectTypeOf<InferOutput<NeverShape>>().toEqualTypeOf<never>();
});

test('AnyShape', () => {
  expectTypeOf<Shape>().toExtend<AnyShape>();

  expectTypeOf<Shape<never>>().toExtend<AnyShape>();

  expectTypeOf<Shape<string, number>>().toExtend<AnyShape>();

  expectTypeOf<StringShape>().toExtend<AnyShape>();

  expectTypeOf<NeverShape>().toExtend<AnyShape>();

  expectTypeOf<ObjectShape<{ aaa: StringShape }, null>>().toExtend<AnyShape>();

  expectTypeOf<{ parse(input: unknown): string }>().not.toExtend<AnyShape>();

  expectTypeOf<InferInput<AnyShape>>().toEqualTypeOf<any>();

  expectTypeOf<InferOutput<AnyShape>>().toEqualTypeOf<any>();
});

test('a shape is assignable to a shape with a wider input and output', () => {
  expectTypeOf<Shape<'aaa'>>().toExtend<Shape<string>>();

  expectTypeOf<Shape<string>>().not.toExtend<Shape<'aaa'>>();

  expectTypeOf<Shape<'aaa', 111>>().toExtend<Shape<string, number>>();

  expectTypeOf<Shape<'aaa', number>>().not.toExtend<Shape<string, 111>>();

  expectTypeOf<StringShape>().toExtend<Shape<string>>();

  expectTypeOf<StringShape>().toExtend<Shape<unknown>>();

  expectTypeOf<StringShape>().not.toExtend<Shape<number>>();

  expectTypeOf<ObjectShape<{ aaa: StringShape }, null>>().toExtend<Shape<{ aaa: string }>>();

  expectTypeOf<ObjectShape<{ aaa: StringShape }, null>>().not.toExtend<Shape<{ aaa: number }>>();
});

test('parse', () => {
  const shape = new Shape<string, number>();

  expectTypeOf(shape.parse('aaa')).toEqualTypeOf<number>();

  expectTypeOf(shape.parseAsync('aaa')).toEqualTypeOf<Promise<number>>();

  expectTypeOf(shape.try('aaa')).toEqualTypeOf<Ok<number> | Err>();

  expectTypeOf(shape.tryAsync('aaa')).toEqualTypeOf<Promise<Ok<number> | Err>>();

  // A promise isn't wrapped in a promise
  expectTypeOf(new Shape<string, Promise<number>>().parseAsync('aaa')).toEqualTypeOf<Promise<number>>();
});

test('parseOrDefault', () => {
  expectTypeOf(stringShape.parseOrDefault(111)).toEqualTypeOf<string | undefined>();

  expectTypeOf<string | true>(stringShape.parseOrDefault(111, true)).toEqualTypeOf<string | true>();

  expectTypeOf<string | 111>(stringShape.parseOrDefault('aaa', 111)).toEqualTypeOf<string | 111>();

  expectTypeOf<111 | 222 | 333 | 444>(enumShape.parseOrDefault('aaa', 444)).toEqualTypeOf<111 | 222 | 333 | 444>();
});

test('parseOrDefaultAsync', () => {
  expectTypeOf(stringShape.parseOrDefaultAsync(111)).toEqualTypeOf<Promise<string | undefined>>();

  expectTypeOf<Promise<string | 111>>(stringShape.parseOrDefaultAsync('aaa', 111)).toEqualTypeOf<
    Promise<string | 111>
  >();

  expectTypeOf<Promise<111 | 222 | 333 | 444>>(enumShape.parseOrDefaultAsync('aaa', 444)).toEqualTypeOf<
    Promise<111 | 222 | 333 | 444>
  >();
});

test('check', () => {
  expectTypeOf(stringShape.check(() => null)).toEqualTypeOf<StringShape>();

  expectTypeOf(
    new Shape<string, number>().check(
      (value, param) => {
        expectTypeOf(value).toEqualTypeOf<number>();
        expectTypeOf(param).toEqualTypeOf<boolean>();

        return null;
      },
      { param: true }
    )
  ).toEqualTypeOf<Shape<string, number>>();
});

test('alter', () => {
  expectTypeOf(stringShape.alter((): 'aaa' => 'aaa')).toEqualTypeOf<StringShape>();

  expectTypeOf(stringShape.alter(value => (value === 'aaa' ? 'aaa' : 'bbb'))['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(stringShape.alter(value => (value === 'aaa' ? 'aaa' : 'bbb'))['$inferOutput']).toEqualTypeOf<string>();

  expectTypeOf(
    stringShape.alter(
      (value, param) => {
        expectTypeOf(value).toEqualTypeOf<string>();
        expectTypeOf(param).toEqualTypeOf<number>();

        return value;
      },
      { param: 111 }
    )
  ).toEqualTypeOf<StringShape>();

  expectTypeOf(numberShape.alter(Math.abs).alter(Math.pow, { param: 3 })).toEqualTypeOf<NumberShape>();

  const options = { param: 111 };

  expectTypeOf(
    stringShape.alter((value, _param) => (value === 'aaa' ? 'aaa' : 'bbb'), options)
  ).toEqualTypeOf<StringShape>();
});

test('refine', () => {
  // A type predicate narrows the output
  expectTypeOf(stringShape.refine(isAaa)).toEqualTypeOf<RefineShape<StringShape, 'aaa'>>();

  expectTypeOf(stringShape.refine(isAaa)['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(stringShape.refine(isAaa)['$inferOutput']).toEqualTypeOf<'aaa'>();

  expectTypeOf(stringShape.refine(isAaa, 'bbb')['$inferOutput']).toEqualTypeOf<'aaa'>();

  expectTypeOf(stringShape.refine(isAaa, { param: 111 })['$inferOutput']).toEqualTypeOf<'aaa'>();

  expectTypeOf(stringShape.refine<'aaa'>(isAaa)).toEqualTypeOf<RefineShape<StringShape, 'aaa'>>();

  expectTypeOf(stringShape.refine<'aaa', number>(isAaa, { param: 111 })).toEqualTypeOf<
    RefineShape<StringShape, 'aaa'>
  >();

  expectTypeOf(stringShape.refine((_value): _value is 'aaa' | 'bbb' => true)['$inferOutput']).toEqualTypeOf<
    'aaa' | 'bbb'
  >();

  expectTypeOf(enumShape.refine((_value): _value is 222 => true)['$inferOutput']).toEqualTypeOf<222>();

  expectTypeOf(new Shape().refine((_value: unknown): _value is number => true)['$inferInput']).toEqualTypeOf<any>();

  expectTypeOf(new Shape().refine((_value: unknown): _value is number => true)['$inferOutput']).toEqualTypeOf<number>();

  // A callback that isn't a type predicate returns the shape of the same type
  expectTypeOf(stringShape.refine(value => value.length > 3)).toEqualTypeOf<StringShape>();

  expectTypeOf(stringShape.refine(value => value.length > 3, 'bbb')).toEqualTypeOf<StringShape>();

  expectTypeOf(
    stringShape.refine((value, param: number) => value.length > param, { param: 3 })
  ).toEqualTypeOf<StringShape>();

  // A refined shape is a shape
  expectTypeOf(stringShape.refine(isAaa)).toExtend<Shape<string, 'aaa'>>();

  expectTypeOf(stringShape.refine(isAaa)).toExtend<AnyShape>();
});

test('refine in a contextually typed position', () => {
  expectTypeOf(new ObjectShape({ aaa: stringShape.refine(isAaa) }, null)['$inferOutput']).toEqualTypeOf<{
    aaa: 'aaa';
  }>();

  expectTypeOf(new UnionShape([stringShape.refine(isAaa), numberShape])['$inferOutput']).toEqualTypeOf<
    'aaa' | number
  >();

  const shape: Shape<string, string> = stringShape.refine(isAaa);

  expectTypeOf(shape).toEqualTypeOf<Shape<string, string>>();
});

test('the param of a callback is undefined if there is no param option', () => {
  stringShape.addOperation((_value, param) => {
    expectTypeOf(param).toEqualTypeOf<undefined>();

    return null;
  });

  stringShape.check((_value, param) => {
    expectTypeOf(param).toEqualTypeOf<undefined>();

    return null;
  });

  stringShape.alter((value, param) => {
    expectTypeOf(param).toEqualTypeOf<undefined>();

    return value;
  });

  stringShape.refine((_value, param) => {
    expectTypeOf(param).toEqualTypeOf<undefined>();

    return true;
  }, 'aaa');
});

test('a callback that has a param requires the param option', () => {
  // @ts-expect-error
  stringShape.addOperation((_value, _param: number) => null);

  // @ts-expect-error
  stringShape.addAsyncOperation((_value, _param: number) => Promise.resolve(null));

  // @ts-expect-error
  stringShape.check((_value, _param: number) => null);

  // @ts-expect-error
  stringShape.checkAsync((_value, _param: number) => Promise.resolve(null));

  // @ts-expect-error
  stringShape.alter((value, _param: number) => value);

  // @ts-expect-error
  stringShape.alterAsync((value, _param: number) => Promise.resolve(value));

  // @ts-expect-error
  stringShape.refine((_value, _param: number) => true);

  // @ts-expect-error
  stringShape.refine((_value, _param: number) => true, 'aaa');

  // @ts-expect-error
  stringShape.refine((value, _param: number): value is 'aaa' => value === 'aaa');

  // @ts-expect-error
  stringShape.refineAsync((_value, _param: number) => Promise.resolve(true));

  // @ts-expect-error
  stringShape.refineAsync((_value, _param: number) => Promise.resolve(true), 'aaa');
});

test('RefineShape', () => {
  const isBranded = (_value: number): _value is number & { BRAND: 'zzz' } => true;

  // Methods of Shape preserve the refinement
  expectTypeOf(stringShape.refine(isAaa).check(() => null)['$inferOutput']).toEqualTypeOf<'aaa'>();

  expectTypeOf(stringShape.refine(isAaa).optional()['$inferOutput']).toEqualTypeOf<'aaa' | undefined>();

  expectTypeOf(
    stringShape.refine(isAaa).refine((_value): _value is never => true)['$inferOutput']
  ).toEqualTypeOf<never>();

  // Methods of the refined shape preserve the refinement
  expectTypeOf(stringShape.refine(isAaa).max(2)['$inferOutput']).toEqualTypeOf<'aaa'>();

  expectTypeOf(numberShape.refine(isBranded).coerce()['$inferOutput']).toEqualTypeOf<number & { BRAND: 'zzz' }>();

  expectTypeOf(numberShape.refine(isBranded).coerce().parse(111)).toEqualTypeOf<number & { BRAND: 'zzz' }>();

  expectTypeOf(numberShape.refine(isBranded).int().coerce()['$inferOutput']).toEqualTypeOf<number & { BRAND: 'zzz' }>();

  expectTypeOf(numberShape.refine(isBranded).nan(111)['$inferOutput']).toEqualTypeOf<
    (number & { BRAND: 'zzz' }) | 111
  >();

  expectTypeOf(numberShape.refine(isBranded).brand<{ BRAND2: 'yyy' }>().coerce()['$inferOutput']).toEqualTypeOf<
    number & { BRAND: 'zzz' } & { BRAND2: 'yyy' }
  >();

  // The refined shape extends the base shape
  expectTypeOf(numberShape.refine(isBranded)).toExtend<NumberShape>();

  expectTypeOf(numberShape.refine(isBranded)).toExtend<Shape<number, number & { BRAND: 'zzz' }>>();
});

test('RefineShape of an object', () => {
  const refineShape = objectShape.refine((_value): _value is { aaa: 'aaa' } => true);

  expectTypeOf(refineShape['$inferInput']).toEqualTypeOf<{ aaa: string }>();

  // The inferred output is intersected with the output of the base shape
  expectTypeOf(refineShape['$inferOutput']).toEqualTypeOf<{ aaa: 'aaa' } & { aaa: string }>();

  expectTypeOf(refineShape['$inferOutput']['aaa']).toEqualTypeOf<'aaa'>();

  expectTypeOf(refineShape.parse({})).toEqualTypeOf<{ aaa: 'aaa' }>();

  // Members of the refined shape are available
  expectTypeOf(refineShape.propShapes.aaa).toEqualTypeOf<StringShape>();

  expectTypeOf(refineShape.pick(['aaa'])['$inferOutput']).toEqualTypeOf<{ aaa: string }>();

  // Methods preserve the refinement
  expectTypeOf(refineShape.check(() => null).parse({})).toEqualTypeOf<{ aaa: 'aaa' }>();

  expectTypeOf(refineShape.optional().parse({})).toEqualTypeOf<({ aaa: 'aaa' } & { aaa: string }) | undefined>();

  expectTypeOf(refineShape.plain().parse({})).toEqualTypeOf<{ aaa: 'aaa' }>();

  expectTypeOf(refineShape.plain()['$inferOutput']['aaa']).toEqualTypeOf<'aaa'>();

  expectTypeOf(refineShape.plain().brand<{ BRAND: 'zzz' }>().plain()['$inferOutput']['aaa']).toEqualTypeOf<'aaa'>();

  expectTypeOf(
    objectShape
      .refine((_value): _value is { aaa: string } & { BRAND: 'zzz' } => true)
      .plain()
      .parse({})
  ).toEqualTypeOf<{ aaa: string } & { BRAND: 'zzz' }>();

  // Nested objects, unions and tuples
  expectTypeOf(
    new ObjectShape({ bbb: objectShape, ccc: new ArrayShape([], stringShape) }, null)
      .refine((_value): _value is { bbb: { aaa: 'aaa' }; ccc: ['xxx', 'yyy'] } => true)
      .plain()
      .parse({})
  ).toEqualTypeOf<{ bbb: { aaa: 'aaa' }; ccc: ['xxx', 'yyy'] }>();

  expectTypeOf(
    new ObjectShape({ aaa: stringShape, bbb: numberShape }, null)
      .refine((_value): _value is { aaa: 'xxx'; bbb: 111 } | { aaa: 'yyy'; bbb: 222 } => true)
      .plain()
      .parse({})
  ).toEqualTypeOf<{ aaa: 'xxx'; bbb: 111 } | { aaa: 'yyy'; bbb: 222 }>();

  expectTypeOf(
    new ArrayShape([], stringShape)
      .refine((_value): _value is ['xxx', 'yyy'] => true)
      .min(1)
      .parse([])
  ).toEqualTypeOf<['xxx', 'yyy']>();

  // The refined shape extends the base shape
  expectTypeOf(refineShape).toExtend<typeof objectShape>();

  expectTypeOf(refineShape).toExtend<Shape<{ aaa: string }, { aaa: 'aaa' }>>();
});

test('RefineShape of an output that has any', () => {
  // The refined value isn't intersected with the output of the base shape, because any would replace it
  expectTypeOf(new Shape().refine((_value: unknown): _value is number => true)['$inferOutput']).toEqualTypeOf<number>();

  expectTypeOf(
    new ArrayShape([], new Shape()).refine((_value): _value is string[] => true)['$inferOutput']
  ).toEqualTypeOf<string[]>();

  const refineShape = new ObjectShape({ aaa: new ObjectShape({ bbb: new Shape() }, null) }, null).refine(
    (_value): _value is { aaa: { bbb: string } } => true
  );

  expectTypeOf(refineShape['$inferOutput']).toEqualTypeOf<{ aaa: { bbb: string } }>();

  // Members of the refined shape are available
  expectTypeOf(refineShape.propShapes.aaa.propShapes.bbb).toEqualTypeOf<Shape>();

  // Methods of Shape preserve the refinement
  expectTypeOf(refineShape.check(() => null)['$inferOutput']).toEqualTypeOf<{ aaa: { bbb: string } }>();

  // Methods of the refined shape don't preserve the refinement
  expectTypeOf(refineShape.plain()['$inferOutput']).toEqualTypeOf<{ aaa: { bbb?: any } }>();

  // The refined shape doesn't extend the base shape
  expectTypeOf(refineShape).not.toExtend<ObjectShape<{ aaa: ObjectShape<{ bbb: Shape }, null> }, null>>();
});

test('brand', () => {
  // No brand
  expectTypeOf(stringShape.brand()).toEqualTypeOf<StringShape>();

  // The output brand
  expectTypeOf(stringShape.brand<{ BRAND: 'zzz' }>()).toEqualTypeOf<
    BrandShape<StringShape, unknown, { BRAND: 'zzz' }>
  >();

  expectTypeOf(stringShape.brand<{ BRAND: 'zzz' }>()['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(stringShape.brand<{ BRAND: 'zzz' }>()['$inferOutput']).toEqualTypeOf<string & { BRAND: 'zzz' }>();

  // The input brand and the output brand
  expectTypeOf(stringShape.brand<{ INPUT: 'xxx' }, { OUTPUT: 'yyy' }>()).toEqualTypeOf<
    BrandShape<StringShape, { INPUT: 'xxx' }, { OUTPUT: 'yyy' }>
  >();

  expectTypeOf(stringShape.brand<{ INPUT: 'xxx' }, { OUTPUT: 'yyy' }>()['$inferInput']).toEqualTypeOf<
    string & { INPUT: 'xxx' }
  >();

  expectTypeOf(stringShape.brand<{ INPUT: 'xxx' }, { OUTPUT: 'yyy' }>()['$inferOutput']).toEqualTypeOf<
    string & { OUTPUT: 'yyy' }
  >();

  // Brands are intersected
  expectTypeOf(stringShape.brand<{ BRAND: 'zzz' }>().brand<{ BRAND2: 'yyy' }>()['$inferOutput']).toEqualTypeOf<
    string & { BRAND: 'zzz' } & { BRAND2: 'yyy' }
  >();

  // The output that was converted is branded
  expectTypeOf(stringShape.convert(parseFloat).brand<{ BRAND: 'zzz' }>()['$inferOutput']).toEqualTypeOf<
    number & { BRAND: 'zzz' }
  >();

  // The output that was refined is branded
  expectTypeOf(stringShape.refine(isAaa).brand<{ BRAND: 'zzz' }>()['$inferOutput']).toEqualTypeOf<
    'aaa' & { BRAND: 'zzz' }
  >();
});

test('brand in a contextually typed position', () => {
  expectTypeOf(new ObjectShape({ aaa: stringShape.brand() }, null)['$inferOutput']).toEqualTypeOf<{ aaa: string }>();

  expectTypeOf(new ObjectShape({ aaa: stringShape.brand<{ BRAND: 'zzz' }>() }, null)['$inferOutput']).toEqualTypeOf<{
    aaa: string & { BRAND: 'zzz' };
  }>();

  expectTypeOf(new UnionShape([stringShape.brand(), numberShape])['$inferOutput']).toEqualTypeOf<string | number>();

  const shape: Shape<string, string> = stringShape.brand<{ BRAND: 'zzz' }>();

  expectTypeOf(shape).toEqualTypeOf<Shape<string, string>>();
});

test('BrandShape', () => {
  const brandShape = new Shape<string>().brand<{ BRAND: 'zzz' }>();

  expectTypeOf(brandShape.parse('aaa')).toEqualTypeOf<InferOutput<typeof brandShape>>();

  expectTypeOf('aaa').not.toEqualTypeOf<InferOutput<typeof brandShape>>();

  expectTypeOf(new Shape<string>().brand<{ BRAND: 'bbb' }>()['$inferOutput']).not.toEqualTypeOf<
    InferOutput<typeof brandShape>
  >();

  // Every method that returns the output returns the branded output
  expectTypeOf(brandShape.try('aaa')).toEqualTypeOf<Ok<string & { BRAND: 'zzz' }> | Err>();

  expectTypeOf(brandShape.parseOrDefault('aaa')).toEqualTypeOf<(string & { BRAND: 'zzz' }) | undefined>();

  // Callbacks receive the branded output
  brandShape.check(value => {
    expectTypeOf(value).toEqualTypeOf<string & { BRAND: 'zzz' }>();

    return null;
  });

  // The converter receives the branded output, and the converted shape keeps the input brand
  expectTypeOf(
    stringShape.brand<{ BRAND: 'yyy' }, { BRAND: 'zzz' }>().convert(value => {
      expectTypeOf(value).toEqualTypeOf<string & { BRAND: 'zzz' }>();

      return 111;
    })
  ).toEqualTypeOf<Shape<string & { BRAND: 'yyy' }, number>>();

  // Methods of the branded shape preserve the brand
  expectTypeOf(numberShape.brand<{ BRAND: 'zzz' }>().int()['$inferOutput']).toEqualTypeOf<number & { BRAND: 'zzz' }>();

  expectTypeOf(numberShape.brand<{ BRAND: 'zzz' }>().nan(111)['$inferOutput']).toEqualTypeOf<
    (number & { BRAND: 'zzz' }) | 111
  >();

  expectTypeOf(numberShape.brand<{ BRAND: 'zzz' }>().coerce()['$inferOutput']).toEqualTypeOf<
    number & { BRAND: 'zzz' }
  >();

  expectTypeOf(numberShape.coerce().brand<{ BRAND: 'zzz' }>()['$inferOutput']).toEqualTypeOf<
    number & { BRAND: 'zzz' }
  >();

  expectTypeOf(numberShape.brand<{ BRAND: 'zzz' }>().refine(value => value > 0)['$inferOutput']).toEqualTypeOf<
    number & { BRAND: 'zzz' }
  >();

  // The branded shape extends the base shape
  expectTypeOf(numberShape.brand<{ BRAND: 'zzz' }>()).toExtend<NumberShape>();

  expectTypeOf(numberShape.brand<{ BRAND: 'zzz' }>()).toExtend<Shape<number, number & { BRAND: 'zzz' }>>();

  expectTypeOf(numberShape.brand<{ BRAND: 'zzz' }>()).toExtend<AnyShape>();

  // deepPartial is visible on branded shapes
  expectTypeOf(objectShape.brand<{ BRAND: 'zzz' }>().deepPartial()['$inferOutput']).toEqualTypeOf<{ aaa?: string }>();

  // Branded shapes are transparent for deepPartial
  expectTypeOf(
    new ObjectShape({ bbb: objectShape.brand<{ BRAND: 'zzz' }>() }, null).deepPartial()['$inferOutput']
  ).toEqualTypeOf<{ bbb?: { aaa?: string } }>();
});

test('BrandShape of an object', () => {
  const brandShape = new ObjectShape({ aaa: new StringShape(), bbb: new NumberShape().optional() }, null).brand<{
    BRAND: 'zzz';
  }>();

  expectTypeOf(brandShape['$inferInput']).toEqualTypeOf<{ aaa: string; bbb?: number }>();

  expectTypeOf(brandShape['$inferOutput']).toEqualTypeOf<{ aaa: string; bbb?: number } & { BRAND: 'zzz' }>();

  expectTypeOf(brandShape.parse({})).toEqualTypeOf<{ aaa: string; bbb?: number } & { BRAND: 'zzz' }>();

  // The branded shape extends the object shape
  expectTypeOf(brandShape).toExtend<ObjectShape<{ aaa: StringShape; bbb: Shape<number | undefined> }, null>>();

  expectTypeOf(brandShape.propShapes.aaa).toEqualTypeOf<StringShape>();

  expectTypeOf(brandShape.keys).toEqualTypeOf<readonly string[]>();

  // Methods that return the same shape preserve the brand
  expectTypeOf(brandShape.plain()['$inferOutput']).toEqualTypeOf<{ aaa: string; bbb?: number } & { BRAND: 'zzz' }>();

  expectTypeOf(brandShape.allKeys(['aaa', 'bbb'])['$inferOutput']).toEqualTypeOf<
    { aaa: string; bbb?: number } & { BRAND: 'zzz' }
  >();

  expectTypeOf(brandShape.check(() => null)['$inferOutput']).toEqualTypeOf<
    { aaa: string; bbb?: number } & { BRAND: 'zzz' }
  >();

  expectTypeOf(brandShape.optional()['$inferOutput']).toEqualTypeOf<
    ({ aaa: string; bbb?: number } & { BRAND: 'zzz' }) | undefined
  >();

  // Methods that return a new object shape don't preserve the brand
  expectTypeOf(brandShape.pick(['aaa'])['$inferOutput']).toEqualTypeOf<{ aaa: string }>();

  expectTypeOf(brandShape.exact()['$inferOutput']).toEqualTypeOf<{ aaa: string; bbb?: number }>();

  // Only the output of a nested branded shape is branded
  expectTypeOf(new ObjectShape({ ccc: brandShape }, null)['$inferInput']).toEqualTypeOf<{
    ccc: { aaa: string; bbb?: number };
  }>();

  expectTypeOf(new ObjectShape({ ccc: brandShape }, null)['$inferOutput']).toEqualTypeOf<{
    ccc: { aaa: string; bbb?: number } & { BRAND: 'zzz' };
  }>();

  expectTypeOf(new ArrayShape<[], typeof brandShape>([], brandShape)['$inferOutput']).toEqualTypeOf<
    Array<{ aaa: string; bbb?: number } & { BRAND: 'zzz' }>
  >();

  // The input is branded if two brands are provided
  expectTypeOf(objectShape.brand<{ BRAND: 'zzz' }, { BRAND: 'zzz' }>()['$inferInput']).toEqualTypeOf<
    { aaa: string } & { BRAND: 'zzz' }
  >();
});

test('convert', () => {
  expectTypeOf(stringShape.convert(parseFloat)).toEqualTypeOf<Shape<string, number>>();

  expectTypeOf(stringShape.convertAsync(value => Promise.resolve(parseFloat(value)))).toEqualTypeOf<
    Shape<string, number>
  >();

  // The converter receives the output
  expectTypeOf(
    new Shape<string, number>().convert(value => {
      expectTypeOf(value).toEqualTypeOf<number>();

      return true;
    })
  ).toEqualTypeOf<Shape<string, boolean>>();

  // The literal type is preserved if it is requested
  expectTypeOf(stringShape.convert((): 'aaa' => 'aaa')['$inferOutput']).toEqualTypeOf<'aaa'>();

  expectTypeOf(stringShape.convert(() => 'aaa')['$inferOutput']).toEqualTypeOf<string>();
});

test('to', () => {
  const pipeShape = new Shape<string, number>().to(new Shape<number, boolean>());

  expectTypeOf(pipeShape).toEqualTypeOf<PipeShape<Shape<string, number>, Shape<number, boolean>>>();

  expectTypeOf(pipeShape['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(pipeShape['$inferOutput']).toEqualTypeOf<boolean>();

  expectTypeOf(pipeShape.inputShape).toEqualTypeOf<Shape<string, number>>();

  expectTypeOf(pipeShape.outputShape).toEqualTypeOf<Shape<number, boolean>>();
});

test('replace', () => {
  expectTypeOf(numberShape.replace('aaa', true)).toEqualTypeOf<ReplaceShape<NumberShape, 'aaa', true>>();

  expectTypeOf(numberShape.replace('aaa', true)['$inferInput']).toEqualTypeOf<number | 'aaa'>();

  expectTypeOf(numberShape.replace('aaa', true)['$inferOutput']).toEqualTypeOf<number | true>();

  expectTypeOf(numberShape.replace(222, 'aaa')['$inferInput']).toEqualTypeOf<number>();

  expectTypeOf(numberShape.replace(222, 'aaa')['$inferOutput']).toEqualTypeOf<number | 'aaa'>();

  expectTypeOf(numberShape.replace(NaN, 0)['$inferInput']).toEqualTypeOf<number>();

  expectTypeOf(numberShape.replace(NaN, 0)['$inferOutput']).toEqualTypeOf<number>();

  // The replaced literal is excluded from the output
  expectTypeOf(enumShape.replace(222, 'aaa')['$inferInput']).toEqualTypeOf<111 | 222 | 333>();

  expectTypeOf(enumShape.replace(222, 'aaa')['$inferOutput']).toEqualTypeOf<111 | 'aaa' | 333>();

  expectTypeOf(enumShape.replace(NaN, 0)['$inferInput']).toEqualTypeOf<number>();

  expectTypeOf(enumShape.replace(NaN, 0)['$inferOutput']).toEqualTypeOf<111 | 222 | 333 | 0>();

  expectTypeOf(new Shape<boolean>().replace(true, 'aaa')['$inferOutput']).toEqualTypeOf<false | 'aaa'>();

  expectTypeOf(new ConstShape<111>(111).replace(111, 222)['$inferOutput']).toEqualTypeOf<222>();

  expectTypeOf(new Shape<StringEnum>().replace(StringEnum.AAA, 111)['$inferOutput']).toEqualTypeOf<
    StringEnum.BBB | 111
  >();
});

test('replace excludes only a type of a single value', () => {
  // A primitive
  expectTypeOf(enumShape.replace(222 as number, 'aaa')['$inferOutput']).toEqualTypeOf<111 | 222 | 333 | 'aaa'>();

  expectTypeOf(new Shape<boolean>().replace(true as boolean, 'aaa')['$inferOutput']).toEqualTypeOf<boolean | 'aaa'>();

  // A union
  expectTypeOf(enumShape.replace(111 as 111 | 222, 'aaa')['$inferOutput']).toEqualTypeOf<111 | 222 | 333 | 'aaa'>();

  expectTypeOf(
    new Shape<string | null | undefined>().replace(null as null | undefined, 111)['$inferOutput']
  ).toEqualTypeOf<string | null | undefined | 111>();

  // An object
  expectTypeOf(objectShape.replace({ aaa: 'bbb' }, 111)['$inferOutput']).toEqualTypeOf<{ aaa: string } | 111>();

  expectTypeOf(new Shape<string[]>().replace(['aaa'], 111)['$inferOutput']).toEqualTypeOf<string[] | 111>();

  expectTypeOf(new Shape<Date | null>().replace(new Date(), 111)['$inferOutput']).toEqualTypeOf<Date | null | 111>();

  // A member of a numeric enum
  expectTypeOf(new Shape<NumberEnum>().replace(NumberEnum.AAA, 'aaa')['$inferOutput']).toEqualTypeOf<
    NumberEnum | 'aaa'
  >();

  // any, unknown and never
  expectTypeOf(enumShape.replace(111 as any, 'aaa')['$inferOutput']).toEqualTypeOf<111 | 222 | 333 | 'aaa'>();

  expectTypeOf(enumShape.replace(111 as unknown as object, 'aaa')['$inferOutput']).toEqualTypeOf<
    111 | 222 | 333 | 'aaa'
  >();
});

test('allow', () => {
  expectTypeOf(stringShape.allow(111)).toEqualTypeOf<AllowShape<StringShape, 111>>();

  expectTypeOf(stringShape.allow(111)).toEqualTypeOf<ReplaceShape<StringShape, 111, 111>>();

  expectTypeOf(stringShape.allow(111)['$inferInput']).toEqualTypeOf<string | 111>();

  expectTypeOf(stringShape.allow(111)['$inferOutput']).toEqualTypeOf<string | 111>();

  expectTypeOf(numberShape.allow(Infinity)['$inferOutput']).toEqualTypeOf<number>();

  expectTypeOf(stringShape.allow({ aaa: 111 })['$inferOutput']).toEqualTypeOf<string | { aaa: number }>();
});

test('optional', () => {
  expectTypeOf(stringShape.optional()).toEqualTypeOf<AllowShape<StringShape, undefined>>();

  expectTypeOf(stringShape.optional()['$inferInput']).toEqualTypeOf<string | undefined>();

  expectTypeOf(stringShape.optional()['$inferOutput']).toEqualTypeOf<string | undefined>();

  expectTypeOf(stringShape.optional(111)).toEqualTypeOf<ReplaceShape<StringShape, undefined, 111>>();

  expectTypeOf(stringShape.optional(111)['$inferInput']).toEqualTypeOf<string | undefined>();

  expectTypeOf(stringShape.optional(111)['$inferOutput']).toEqualTypeOf<string | 111>();

  expectTypeOf(stringShape.optional('aaa')['$inferOutput']).toEqualTypeOf<string>();

  // The default value replaces undefined that the base shape allows
  expectTypeOf(stringShape.optional().optional(111)['$inferOutput']).toEqualTypeOf<string | 111>();
});

test('nullable', () => {
  expectTypeOf(stringShape.nullable()).toEqualTypeOf<AllowShape<StringShape, null>>();

  expectTypeOf(stringShape.nullable()['$inferInput']).toEqualTypeOf<string | null>();

  expectTypeOf(stringShape.nullable()['$inferOutput']).toEqualTypeOf<string | null>();

  expectTypeOf(stringShape.nullable(111)).toEqualTypeOf<ReplaceShape<StringShape, null, 111>>();

  expectTypeOf(stringShape.nullable(111)['$inferInput']).toEqualTypeOf<string | null>();

  expectTypeOf(stringShape.nullable(111)['$inferOutput']).toEqualTypeOf<string | 111>();
});

test('nullish', () => {
  expectTypeOf(stringShape.nullish()).toEqualTypeOf<AllowShape<AllowShape<StringShape, null>, undefined>>();

  expectTypeOf(stringShape.nullish()['$inferInput']).toEqualTypeOf<string | null | undefined>();

  expectTypeOf(stringShape.nullish()['$inferOutput']).toEqualTypeOf<string | null | undefined>();

  expectTypeOf(stringShape.nullish(111)).toEqualTypeOf<
    ReplaceShape<ReplaceShape<StringShape, null, 111>, undefined, 111>
  >();

  expectTypeOf(stringShape.nullish(111)['$inferInput']).toEqualTypeOf<string | null | undefined>();

  expectTypeOf(stringShape.nullish(111)['$inferOutput']).toEqualTypeOf<string | 111>();
});

test('deny', () => {
  expectTypeOf(enumShape.deny(222)).toEqualTypeOf<DenyShape<EnumShape<111 | 222 | 333>, 222>>();

  expectTypeOf(enumShape.deny(222)['$inferInput']).toEqualTypeOf<111 | 333>();

  expectTypeOf(enumShape.deny(222)['$inferOutput']).toEqualTypeOf<111 | 333>();

  expectTypeOf(numberShape.deny(111)['$inferInput']).toEqualTypeOf<number>();

  expectTypeOf(numberShape.deny(111)['$inferOutput']).toEqualTypeOf<number>();

  expectTypeOf(new Shape<boolean>().deny(true)['$inferOutput']).toEqualTypeOf<false>();

  expectTypeOf(new Shape<StringEnum>().deny(StringEnum.AAA)['$inferOutput']).toEqualTypeOf<StringEnum.BBB>();

  // The denied value must be an input or an output
  expectTypeOf(enumShape.deny).parameter(0).toEqualTypeOf<111 | 222 | 333>();
});

test('deny excludes only a type of a single value', () => {
  expectTypeOf(enumShape.deny(111 as 111 | 222)['$inferOutput']).toEqualTypeOf<111 | 222 | 333>();

  expectTypeOf(new Shape<boolean>().deny(true as boolean)['$inferOutput']).toEqualTypeOf<boolean>();

  expectTypeOf(objectShape.deny({ aaa: 'bbb' })['$inferInput']).toEqualTypeOf<{ aaa: string }>();

  expectTypeOf(objectShape.deny({ aaa: 'bbb' })['$inferOutput']).toEqualTypeOf<{ aaa: string }>();

  expectTypeOf(new Shape<Date>().deny(new Date())['$inferOutput']).toEqualTypeOf<Date>();

  expectTypeOf(new Shape<NumberEnum>().deny(NumberEnum.AAA)['$inferOutput']).toEqualTypeOf<NumberEnum>();
});

test('nonOptional', () => {
  expectTypeOf(stringShape.nonOptional()).toEqualTypeOf<DenyShape<StringShape, undefined>>();

  expectTypeOf(stringShape.optional().nonOptional()['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(stringShape.optional().nonOptional()['$inferOutput']).toEqualTypeOf<string>();

  expectTypeOf(stringShape.nullish().nonOptional()['$inferOutput']).toEqualTypeOf<string | null>();
});

test('catch', () => {
  expectTypeOf(numberShape.catch()).toEqualTypeOf<CatchShape<NumberShape, undefined>>();

  expectTypeOf(numberShape.catch()['$inferInput']).toEqualTypeOf<number>();

  expectTypeOf(numberShape.catch()['$inferOutput']).toEqualTypeOf<number | undefined>();

  expectTypeOf(numberShape.catch('aaa')['$inferOutput']).toEqualTypeOf<number | 'aaa'>();

  expectTypeOf(numberShape.catch(() => 'aaa')['$inferOutput']).toEqualTypeOf<number | 'aaa'>();

  expectTypeOf(numberShape.catch(null)['$inferOutput']).toEqualTypeOf<number | null>();
});

test('exclude', () => {
  expectTypeOf(enumShape.exclude(numberShape)).toEqualTypeOf<ExcludeShape<EnumShape<111 | 222 | 333>, NumberShape>>();

  expectTypeOf(enumShape.exclude(numberShape)['$inferInput']).toEqualTypeOf<111 | 222 | 333>();

  expectTypeOf(enumShape.exclude(numberShape)['$inferOutput']).toEqualTypeOf<never>();

  expectTypeOf(enumShape.exclude(new ConstShape<222>(222))['$inferInput']).toEqualTypeOf<111 | 222 | 333>();

  expectTypeOf(enumShape.exclude(new ConstShape<222>(222))['$inferOutput']).toEqualTypeOf<111 | 333>();

  expectTypeOf(new UnionShape([stringShape, numberShape]).exclude(stringShape)['$inferOutput']).toEqualTypeOf<number>();

  expectTypeOf(stringShape.exclude(new ConstShape<'aaa'>('aaa'))['$inferOutput']).toEqualTypeOf<string>();
});

test('not', () => {
  expectTypeOf(enumShape.not(numberShape)).toEqualTypeOf<NotShape<EnumShape<111 | 222 | 333>, NumberShape>>();

  expectTypeOf(enumShape.not(numberShape)['$inferInput']).toEqualTypeOf<111 | 222 | 333>();

  expectTypeOf(enumShape.not(numberShape)['$inferOutput']).toEqualTypeOf<111 | 222 | 333>();

  expectTypeOf(enumShape.not(new ConstShape<222>(222))['$inferInput']).toEqualTypeOf<111 | 222 | 333>();

  expectTypeOf(enumShape.not(new ConstShape<222>(222))['$inferOutput']).toEqualTypeOf<111 | 222 | 333>();

  // ExcludeShape is NotShape
  expectTypeOf(enumShape.exclude(numberShape)).toExtend<NotShape<AnyShape, AnyShape>>();
});

test('deepPartial', () => {
  expectTypeOf<DeepPartialShape<StringShape>>().toEqualTypeOf<StringShape>();

  expectTypeOf<InferOutput<DeepPartialShape<typeof objectShape>>>().toEqualTypeOf<{ aaa?: string }>();

  // The converted shape is opaque for deepPartial
  expectTypeOf(
    new ObjectShape({ bbb: objectShape.convert(value => value) }, null).deepPartial()['$inferInput']
  ).toEqualTypeOf<{ bbb?: { aaa: string } }>();

  expectTypeOf(
    new ObjectShape({ bbb: objectShape.convert(value => value) }, null).deepPartial()['$inferOutput']
  ).toEqualTypeOf<{ bbb?: { aaa: string } }>();

  const yearsShape = new ObjectShape(
    { years: new ArrayShape<[], StringShape>([], new StringShape()).convert(years => years.map(parseFloat)) },
    null
  );

  expectTypeOf(yearsShape.deepPartial()['$inferInput']).toEqualTypeOf<{ years?: string[] }>();

  expectTypeOf(yearsShape.deepPartial()['$inferOutput']).toEqualTypeOf<{ years?: number[] }>();

  // PipeShape
  const pipeShape = new ObjectShape({ aaa: stringShape.convert(parseFloat) }, null).to(
    new ObjectShape({ aaa: numberShape }, null)
  );

  expectTypeOf(pipeShape.deepPartial()['$inferInput']).toEqualTypeOf<{ aaa?: string }>();

  expectTypeOf(pipeShape.deepPartial()['$inferOutput']).toEqualTypeOf<{ aaa?: number }>();

  // ReplaceShape
  expectTypeOf(objectShape.optional().deepPartial()['$inferOutput']).toEqualTypeOf<{ aaa?: string } | undefined>();

  expectTypeOf(objectShape.nullable(111).deepPartial()['$inferInput']).toEqualTypeOf<{ aaa?: string } | null>();

  expectTypeOf(objectShape.nullable(111).deepPartial()['$inferOutput']).toEqualTypeOf<{ aaa?: string } | 111>();

  // DenyShape
  expectTypeOf(
    new UnionShape([objectShape, new ConstShape<111>(111)]).deny(111).deepPartial()['$inferOutput']
  ).toEqualTypeOf<{ aaa?: string }>();

  // CatchShape
  expectTypeOf(objectShape.catch().deepPartial()['$inferOutput']).toEqualTypeOf<{ aaa?: string } | undefined>();

  expectTypeOf(objectShape.catch(111).deepPartial()['$inferOutput']).toEqualTypeOf<{ aaa?: string } | 111>();

  // ExcludeShape
  expectTypeOf(objectShape.exclude(stringShape).deepPartial()['$inferOutput']).toEqualTypeOf<{ aaa?: string }>();

  expectTypeOf(objectShape.not(stringShape).deepPartial()['$inferOutput']).toEqualTypeOf<{ aaa?: string }>();
});

test('a wrapper is assignable to a wrapper of a wider shape', () => {
  expectTypeOf<PipeShape<StringShape, NumberShape>>().toExtend<PipeShape<AnyShape, AnyShape>>();

  expectTypeOf<PipeShape<StringShape, NumberShape>>().toExtend<PipeShape<Shape<string>, Shape<number>>>();

  expectTypeOf<PipeShape<StringShape, NumberShape>>().not.toExtend<PipeShape<NumberShape, NumberShape>>();

  expectTypeOf<ReplaceShape<StringShape, undefined, 111>>().toExtend<ReplaceShape<AnyShape, unknown, unknown>>();

  expectTypeOf<ReplaceShape<StringShape, undefined, 111>>().toExtend<ReplaceShape<Shape<string>, undefined, number>>();

  expectTypeOf<ReplaceShape<StringShape, undefined, 111>>().not.toExtend<ReplaceShape<NumberShape, undefined, 111>>();

  expectTypeOf<AllowShape<StringShape, undefined>>().toExtend<AllowShape<AnyShape, undefined>>();

  expectTypeOf<CatchShape<StringShape, 111>>().toExtend<CatchShape<AnyShape, unknown>>();

  expectTypeOf<CatchShape<StringShape, 111>>().toExtend<CatchShape<Shape<string>, number>>();

  expectTypeOf<NotShape<StringShape, NumberShape>>().toExtend<NotShape<AnyShape, AnyShape>>();
});

test('DenyShape and ExcludeShape require the same denied value and excluded shape', () => {
  // The base shape can be wider
  expectTypeOf<DenyShape<StringShape, 'aaa'>>().toExtend<DenyShape<AnyShape, 'aaa'>>();

  expectTypeOf<DenyShape<StringShape, 'aaa'>>().toExtend<DenyShape<Shape<string>, 'aaa'>>();

  expectTypeOf<ExcludeShape<StringShape, NumberShape>>().toExtend<ExcludeShape<AnyShape, NumberShape>>();

  // A wider denied value or a wider excluded shape excludes more from the output
  expectTypeOf<DenyShape<StringShape, 'aaa'>>().not.toExtend<DenyShape<StringShape, string>>();

  expectTypeOf<ExcludeShape<StringShape, ConstShape<'aaa'>>>().not.toExtend<ExcludeShape<StringShape, AnyShape>>();

  // any is assignable to both
  expectTypeOf<DenyShape<StringShape, 'aaa'>>().toExtend<DenyShape<any, any>>();

  expectTypeOf<ExcludeShape<StringShape, NumberShape>>().toExtend<ExcludeShape<any, any>>();
});
