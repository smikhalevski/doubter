import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.ts';

test('alias', () => {
  expectTypeOf(d.function()['$inferOutput']).toEqualTypeOf<() => any>();

  expectTypeOf(d.function()).toEqualTypeOf<d.FunctionShape<d.ArrayShape<[], null>, null, null>>();

  expectTypeOf(d.fn()).toEqualTypeOf<d.FunctionShape<d.ArrayShape<[], null>, null, null>>();
});

test('arguments', () => {
  expectTypeOf(d.fn([d.string()])).toEqualTypeOf<d.FunctionShape<d.ArrayShape<[d.StringShape], null>, null, null>>();

  expectTypeOf(d.fn(d.array(d.string()))).toEqualTypeOf<d.FunctionShape<d.ArrayShape<[], d.StringShape>, null, null>>();

  expectTypeOf(d.fn()['$inferOutput']).toEqualTypeOf<() => any>();

  expectTypeOf(d.fn([d.string()])['$inferOutput']).toEqualTypeOf<(arg: string) => any>();

  expectTypeOf(d.fn([d.string(), d.number()])['$inferOutput']).toEqualTypeOf<(arg1: string, arg2: number) => any>();

  expectTypeOf(d.fn(d.tuple([d.string()]))['$inferOutput']).toEqualTypeOf<(arg: string) => any>();

  expectTypeOf(d.fn(d.tuple([d.string(), d.number()]))['$inferOutput']).toEqualTypeOf<
    (arg1: string, arg2: number) => any
  >();

  expectTypeOf(d.fn(d.tuple([d.string(), d.number()]).rest(d.boolean()))['$inferOutput']).toEqualTypeOf<
    (arg1: string, arg2: number, ...args: boolean[]) => any
  >();

  expectTypeOf(d.fn(d.array())['$inferOutput']).toEqualTypeOf<(...args: any[]) => any>();

  expectTypeOf(d.fn(d.array(d.string()))['$inferOutput']).toEqualTypeOf<(...args: string[]) => any>();

  expectTypeOf(d.fn(d.or([d.array(d.string()), d.tuple([d.string(), d.number()])]))['$inferOutput']).toEqualTypeOf<
    (...args: string[] | [string, number]) => any
  >();

  expectTypeOf(d.fn([d.string().convert(parseFloat)])['$inferOutput']).toEqualTypeOf<(arg: string) => any>();

  expectTypeOf(d.fn([d.string().convert(parseFloat)])['$inferInput']).toEqualTypeOf<(arg: number) => any>();

  expectTypeOf(d.fn([d.string().convert(parseFloat)])['$inferInput']).toEqualTypeOf<(arg: number) => any>();

  expectTypeOf(d.fn([d.string().convert(parseFloat)])['$inferOutput']).toEqualTypeOf<(arg: string) => any>();
});
