import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.js';

test('expected types', () => {
  expectTypeOf(d.intersection([d.string(), d.number()])).toEqualTypeOf<
    d.IntersectionShape<[d.StringShape, d.NumberShape]>
  >();

  expectTypeOf(d.and([d.string(), d.number()])).toEqualTypeOf<d.IntersectionShape<[d.StringShape, d.NumberShape]>>();

  expectTypeOf(d.and([d.object({ key1: d.string() }), d.object({ key2: d.number() })])['$inferOutput']).toEqualTypeOf<
    { key1: string } & { key2: number }
  >();

  // A shape that is assignable to another shape is intersected as well
  expectTypeOf(
    d.and([d.or([d.string(), d.number(), d.boolean()]), d.or([d.string(), d.number()])])['$inferOutput']
  ).toEqualTypeOf<string | number>();

  expectTypeOf(d.and([d.never(), d.any()])['$inferOutput']).toEqualTypeOf<never>();
});

test('a readonly tuple of shapes', () => {
  const shapes = [d.object({ key1: d.string() }), d.object({ key2: d.number() })] as const;

  expectTypeOf(d.and(shapes)).toEqualTypeOf<d.IntersectionShape<typeof shapes>>();

  expectTypeOf(d.and(shapes)['$inferOutput']).toEqualTypeOf<{ key1: string } & { key2: number }>();
});
