import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.js';

test('expected types', () => {
  expectTypeOf(d.array()).toEqualTypeOf<d.ArrayShape<[], d.Shape>>();

  expectTypeOf(d.array()['$inferInput']).toEqualTypeOf<any[]>();

  expectTypeOf(d.array()['$inferOutput']).toEqualTypeOf<any[]>();

  expectTypeOf(d.array(d.const(111))).toEqualTypeOf<d.ArrayShape<[], d.ConstShape<111>>>();

  expectTypeOf(d.array(d.const(111))['$inferInput']).toEqualTypeOf<111[]>();

  expectTypeOf(d.array(d.const(111))['$inferOutput']).toEqualTypeOf<111[]>();
});
