import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.ts';

test('expected types', () => {
  expectTypeOf(d.enum([111, 'aaa'])).toEqualTypeOf<d.EnumShape<111 | 'aaa'>>();

  expectTypeOf(d.enum([111, 'aaa'])['$inferInput']).toEqualTypeOf<111 | 'aaa'>();

  expectTypeOf(d.enum([111, 'aaa'])['$inferOutput']).toEqualTypeOf<111 | 'aaa'>();

  enum FooEnum {
    AAA,
    BBB,
  }

  expectTypeOf(d.enum(FooEnum)['$inferInput']).toEqualTypeOf<FooEnum.AAA | FooEnum.BBB>();

  expectTypeOf(d.enum(FooEnum)['$inferOutput']).toEqualTypeOf<FooEnum.AAA | FooEnum.BBB>();

  enum BarEnum {
    AAA = 'aaa',
    BBB = 'bbb',
  }

  expectTypeOf(d.enum(BarEnum)['$inferOutput']).toEqualTypeOf<BarEnum.AAA | BarEnum.BBB>();

  expectTypeOf(d.enum({ AAA: 'aaa', BBB: 'bbb' } as const)['$inferOutput']).toEqualTypeOf<'aaa' | 'bbb'>();

  const enumValues = [111, 'aaa'] as const;

  expectTypeOf(d.enum(enumValues)['$inferInput']).toEqualTypeOf<111 | 'aaa'>();

  expectTypeOf(d.enum(enumValues)['$inferOutput']).toEqualTypeOf<111 | 'aaa'>();
});

test('an array of values can have any length', () => {
  const values: ReadonlyArray<111 | 'aaa'> = [111, 'aaa'];

  expectTypeOf(d.enum(values)).toEqualTypeOf<d.EnumShape<111 | 'aaa'>>();

  expectTypeOf(d.enum(Object.values({ AAA: 'aaa', BBB: 'bbb' } as const))).toEqualTypeOf<d.EnumShape<'aaa' | 'bbb'>>();

  expectTypeOf(d.enum([])).toEqualTypeOf<d.EnumShape<never>>();

  // Literal types aren't preserved without a const assertion
  const mutableValues = ['aaa', 'bbb'];

  expectTypeOf(d.enum(mutableValues)).toEqualTypeOf<d.EnumShape<string>>();
});

test('literal types are preserved in a generic function', () => {
  function enumOf<TValue extends string, TValuesArray extends readonly [TValue, ...TValue[]]>(values: TValuesArray) {
    return d.enum(values);
  }

  expectTypeOf(enumOf(['aaa', 'bbb'])).toEqualTypeOf<d.EnumShape<'aaa' | 'bbb'>>();
});
