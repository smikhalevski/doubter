import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.ts';

test('a record with any keys', () => {
  expectTypeOf(d.record(d.number())).toEqualTypeOf<d.RecordShape<d.Shape<string>, d.NumberShape>>();

  expectTypeOf(d.record(d.number())['$inferInput']).toEqualTypeOf<Record<string, number>>();

  expectTypeOf(d.record(d.number())['$inferOutput']).toEqualTypeOf<Record<string, number>>();

  expectTypeOf(d.record(d.number()).keyShape).toEqualTypeOf<d.Shape<string>>();

  expectTypeOf(d.record(d.number()).deepPartial()['$inferOutput']).toEqualTypeOf<Record<string, number | undefined>>();
});

test('a record with keys that conform a shape', () => {
  expectTypeOf(d.record(d.string(), d.number())).toEqualTypeOf<d.RecordShape<d.StringShape, d.NumberShape>>();

  expectTypeOf(d.record(d.string(), d.boolean().optional())['$inferOutput']).toEqualTypeOf<
    Record<string, boolean | undefined>
  >();

  expectTypeOf(d.record(d.enum(['aaa', 'bbb']), d.number())['$inferOutput']).toEqualTypeOf<
    Record<'aaa' | 'bbb', number>
  >();

  expectTypeOf(
    d.record(
      d.string().convert((): 'bbb' => 'bbb'),
      d.number()
    )['$inferOutput']
  ).toEqualTypeOf<{ bbb: number }>();
});
