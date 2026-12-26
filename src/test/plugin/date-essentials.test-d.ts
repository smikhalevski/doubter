import { expectTypeOf, test } from 'vitest';
import type { Shape } from '../../main/index.ts';
import { DateShape } from '../../main/index.ts';

test('toISOString', () => {
  expectTypeOf(new DateShape().toISOString()).toEqualTypeOf<Shape<Date, string>>();

  expectTypeOf(new DateShape().toISOString()['$inferInput']).toEqualTypeOf<Date>();

  expectTypeOf(new DateShape().toISOString()['$inferOutput']).toEqualTypeOf<string>();
});

test('toMilliseconds', () => {
  expectTypeOf(new DateShape().toMilliseconds()).toEqualTypeOf<Shape<Date, number>>();

  expectTypeOf(new DateShape().toMilliseconds()['$inferInput']).toEqualTypeOf<Date>();

  expectTypeOf(new DateShape().toMilliseconds()['$inferOutput']).toEqualTypeOf<number>();
});
