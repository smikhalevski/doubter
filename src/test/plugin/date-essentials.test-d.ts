import { expectTypeOf, test } from 'vitest';
import type { Shape } from '../../main/index.ts';
import { DateShape } from '../../main/index.ts';

test('toISOString', () => {
  expectTypeOf(new DateShape().toISOString()).toEqualTypeOf<Shape<Date, string>>();

  expectTypeOf(new DateShape().toISOString()['$inferInput']).toEqualTypeOf<Date>();

  expectTypeOf(new DateShape().toISOString()['$inferOutput']).toEqualTypeOf<string>();
});

test('toTimestamp', () => {
  expectTypeOf(new DateShape().toTimestamp()).toEqualTypeOf<Shape<Date, number>>();

  expectTypeOf(new DateShape().toTimestamp()['$inferInput']).toEqualTypeOf<Date>();

  expectTypeOf(new DateShape().toTimestamp()['$inferOutput']).toEqualTypeOf<number>();
});
