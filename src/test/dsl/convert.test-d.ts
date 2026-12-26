import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.js';

test('expected types', () => {
  expectTypeOf(d.convert(() => 'aaa')).toEqualTypeOf<d.Shape<any, string>>();

  expectTypeOf(d.convert(() => 'aaa')['$inferInput']).toEqualTypeOf<any>();

  expectTypeOf(d.convert(() => 'aaa')['$inferOutput']).toEqualTypeOf<string>();

  expectTypeOf(d.convert<string, number>(parseFloat)).toEqualTypeOf<d.Shape<string, number>>();

  expectTypeOf(d.convert<string>(value => value)).toEqualTypeOf<d.Shape<string, string>>();

  expectTypeOf(d.convertAsync(() => Promise.resolve('aaa'))).toEqualTypeOf<d.Shape<any, string>>();

  expectTypeOf(d.convertAsync<string, number>(value => Promise.resolve(parseFloat(value)))).toEqualTypeOf<
    d.Shape<string, number>
  >();
});
