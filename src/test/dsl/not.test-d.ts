import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.ts';

test('expected types', () => {
  expectTypeOf(d.not(d.string())).toEqualTypeOf<d.NotShape<d.Shape, d.StringShape>>();

  expectTypeOf(d.not(d.string())['$inferInput']).toEqualTypeOf<any>();

  expectTypeOf(d.not(d.string())['$inferOutput']).toEqualTypeOf<any>();
});
