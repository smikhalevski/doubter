import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.ts';

test('expected types', () => {
  expectTypeOf(d.any()).toEqualTypeOf<d.Shape<any, any>>();

  expectTypeOf(d.any((_value): _value is 111 => true)).toEqualTypeOf<d.Shape<111, 111>>();

  expectTypeOf(d.any((_value): _value is 111 => true)['$inferInput']).toEqualTypeOf<111>();

  expectTypeOf(d.any((_value): _value is 111 => true)['$inferOutput']).toEqualTypeOf<111>();

  expectTypeOf(d.any<string>()['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(d.any<string>()['$inferOutput']).toEqualTypeOf<string>();

  expectTypeOf(d.any<string>(() => true)['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(d.any<string>(() => true)['$inferOutput']).toEqualTypeOf<string>();

  expectTypeOf(d.any(() => true)).toEqualTypeOf<d.Shape<any, any>>();
});
