import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.ts';

test('expected types', () => {
  expectTypeOf(d.lazy(() => d.string())).toEqualTypeOf<d.LazyShape<d.StringShape, string>>();

  expectTypeOf(d.lazy(() => d.string())['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(d.lazy(() => d.string())['$inferOutput']).toEqualTypeOf<string>();

  // The input is returned instead of a circular reference
  expectTypeOf(d.lazy(() => d.string().convert(parseFloat))['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(d.lazy(() => d.string().convert(parseFloat))['$inferOutput']).toEqualTypeOf<string | number>();
});
