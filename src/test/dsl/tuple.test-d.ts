import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.js';

test('expected types', () => {
  expectTypeOf(d.tuple([d.string(), d.number()])).toEqualTypeOf<d.ArrayShape<[d.StringShape, d.NumberShape], null>>();

  expectTypeOf(d.tuple([d.string(), d.number()])['$inferOutput']).toEqualTypeOf<[string, number]>();

  expectTypeOf(d.tuple([d.string(), d.number()])['$inferOutput']).not.toEqualTypeOf<[string, number, ...unknown[]]>();

  expectTypeOf(d.tuple([d.string(), d.number()]).headShapes[1]['$inferOutput']).toEqualTypeOf<number>();
});

test('a tuple with rest elements', () => {
  expectTypeOf(d.tuple([d.string(), d.number()], d.boolean())).toEqualTypeOf<
    d.ArrayShape<[d.StringShape, d.NumberShape], d.BooleanShape>
  >();

  expectTypeOf(d.tuple([d.string(), d.number()], d.boolean())['$inferOutput']).toEqualTypeOf<
    [string, number, ...boolean[]]
  >();

  expectTypeOf(d.tuple([d.string(), d.number()], null)['$inferOutput']).toEqualTypeOf<[string, number]>();
});

test('a readonly tuple of shapes', () => {
  const shapes = [d.string(), d.number()] as const;

  expectTypeOf(d.tuple(shapes)).toEqualTypeOf<d.ArrayShape<typeof shapes, null>>();

  expectTypeOf(d.tuple(shapes)['$inferOutput']).toEqualTypeOf<[string, number]>();

  expectTypeOf(d.tuple(shapes).readonly()['$inferOutput']).toEqualTypeOf<readonly [string, number]>();
});
