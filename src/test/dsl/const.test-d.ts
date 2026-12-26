import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.js';

test('expected types', () => {
  const value = Symbol();

  expectTypeOf(d.const(111)).toEqualTypeOf<d.ConstShape<111>>();

  expectTypeOf(d.const(111)['$inferOutput']).toEqualTypeOf<111>();

  expectTypeOf(d.const('aaa')['$inferOutput']).toEqualTypeOf<'aaa'>();

  expectTypeOf(d.const(true)['$inferOutput']).toEqualTypeOf<true>();

  expectTypeOf(d.const(null)['$inferOutput']).toEqualTypeOf<null>();

  expectTypeOf(d.const(value)['$inferOutput']).toEqualTypeOf<typeof value>();
});
