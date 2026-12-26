import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.js';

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
