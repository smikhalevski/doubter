import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.ts';

test('expected types', () => {
  expectTypeOf(d.union([d.string(), d.number()])).toEqualTypeOf<d.UnionShape<[d.StringShape, d.NumberShape]>>();

  expectTypeOf(d.or([d.string(), d.number()])).toEqualTypeOf<d.UnionShape<[d.StringShape, d.NumberShape]>>();

  expectTypeOf(d.or([d.string(), d.number(), d.boolean()])['$inferInput']).toEqualTypeOf<string | number | boolean>();

  expectTypeOf(d.or([d.string(), d.number(), d.boolean()])['$inferOutput']).toEqualTypeOf<string | number | boolean>();

  expectTypeOf(d.or([d.object({ key1: d.string() }), d.object({ key2: d.number() })])['$inferOutput']).toEqualTypeOf<
    { key1: string } | { key2: number }
  >();

  expectTypeOf(d.or([d.string(), d.number()]).shapes[1]).toEqualTypeOf<d.NumberShape>();
});

test('a readonly tuple of shapes', () => {
  const shapes = [d.string(), d.number()] as const;

  expectTypeOf(d.or(shapes)).toEqualTypeOf<d.UnionShape<typeof shapes>>();

  expectTypeOf(d.or(shapes)['$inferOutput']).toEqualTypeOf<string | number>();
});
