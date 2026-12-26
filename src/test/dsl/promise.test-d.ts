import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.ts';

test('expected types', () => {
  expectTypeOf(d.promise()).toEqualTypeOf<d.PromiseShape<null>>();

  expectTypeOf(d.promise().parse(Promise.resolve('aaa'))).toEqualTypeOf<Promise<any>>();

  expectTypeOf(d.promise(d.string())).toEqualTypeOf<d.PromiseShape<d.StringShape>>();

  expectTypeOf(d.promise(d.string())['$inferOutput']).toEqualTypeOf<Promise<string>>();

  expectTypeOf(d.promise(d.string()).parseAsync(Promise.resolve('aaa'))).toEqualTypeOf<Promise<string>>();
});
