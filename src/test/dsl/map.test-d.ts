import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.js';

test('expected types', () => {
  expectTypeOf(d.map(d.string(), d.number())).toEqualTypeOf<d.MapShape<d.StringShape, d.NumberShape>>();

  expectTypeOf(d.map(d.string(), d.number())['$inferInput']).toEqualTypeOf<Map<string, number>>();

  expectTypeOf(d.map(d.string(), d.number())['$inferOutput']).toEqualTypeOf<Map<string, number>>();
});
