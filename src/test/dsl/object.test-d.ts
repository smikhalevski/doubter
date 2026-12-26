import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.ts';

test('expected types', () => {
  expectTypeOf(d.object({ aaa: d.string(), bbb: d.number() })).toEqualTypeOf<
    d.ObjectShape<{ aaa: d.StringShape; bbb: d.NumberShape }, null>
  >();

  expectTypeOf(d.object({ aaa: d.string(), bbb: d.number() })['$inferInput']).toEqualTypeOf<{
    aaa: string;
    bbb: number;
  }>();

  expectTypeOf(d.object({ aaa: d.string(), bbb: d.number() })['$inferOutput']).toEqualTypeOf<{
    aaa: string;
    bbb: number;
  }>();

  expectTypeOf(d.object({ aaa: d.string().optional() })['$inferOutput']).toEqualTypeOf<{ aaa?: string }>();

  expectTypeOf(d.object({ aaa: d.any() })['$inferOutput']).toEqualTypeOf<{ aaa?: any }>();

  expectTypeOf(d.object({})['$inferOutput']).toEqualTypeOf<{}>();
});
