import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.ts';

test('expected types', () => {
  expectTypeOf(d.convert(() => 'aaa')).toEqualTypeOf<d.Shape<any, string>>();

  expectTypeOf(d.convert(() => 'aaa')['$inferInput']).toEqualTypeOf<any>();

  expectTypeOf(d.convert(() => 'aaa')['$inferOutput']).toEqualTypeOf<string>();

  expectTypeOf(d.convert<string, number>(parseFloat)).toEqualTypeOf<d.Shape<string, number>>();

  expectTypeOf(d.convert(parseFloat)).toEqualTypeOf<d.Shape<any, number>>();

  expectTypeOf(d.convert<string>(value => value)).toEqualTypeOf<d.Shape<string, string>>();

  expectTypeOf(d.convertAsync(() => Promise.resolve('aaa'))).toEqualTypeOf<d.Shape<any, string>>();

  expectTypeOf(d.convertAsync<string, number>(value => Promise.resolve(parseFloat(value)))).toEqualTypeOf<
    d.Shape<string, number>
  >();
});

test('the callback receives a value of the input type', () => {
  d.convert<string, number>(value => {
    expectTypeOf(value).toEqualTypeOf<string>();

    return 111;
  });

  d.convertAsync<string, number>(value => {
    expectTypeOf(value).toEqualTypeOf<string>();

    return Promise.resolve(111);
  });

  // @ts-expect-error
  d.convert<string, number>((_value: number) => 111);

  // @ts-expect-error
  d.convertAsync<string, number>((_value: number) => Promise.resolve(111));
});
