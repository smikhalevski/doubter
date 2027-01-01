import { expectTypeOf, test } from 'vitest';
import type { AnyShape, NumberShape, Shape } from '../../main/index.ts';
import { ObjectShape, PromiseShape, StringShape } from '../../main/index.ts';

const promiseShape = new PromiseShape(new StringShape());

test('PromiseShape', () => {
  expectTypeOf(promiseShape).toEqualTypeOf<PromiseShape<StringShape>>();

  expectTypeOf(promiseShape['$inferInput']).toEqualTypeOf<Promise<string>>();

  expectTypeOf(promiseShape['$inferOutput']).toEqualTypeOf<Promise<string>>();

  expectTypeOf(promiseShape.valueShape).toEqualTypeOf<StringShape>();

  expectTypeOf(promiseShape.parse(Promise.resolve('aaa'))).toEqualTypeOf<Promise<string>>();

  // A promise isn't wrapped in a promise
  expectTypeOf(promiseShape.parseAsync(Promise.resolve('aaa'))).toEqualTypeOf<Promise<string>>();
});

test('the value that is not parsed', () => {
  expectTypeOf(new PromiseShape(null)).toEqualTypeOf<PromiseShape<null>>();

  expectTypeOf(new PromiseShape(null)['$inferInput']).toEqualTypeOf<Promise<any>>();

  expectTypeOf(new PromiseShape(null)['$inferOutput']).toEqualTypeOf<Promise<any>>();

  expectTypeOf(new PromiseShape(null).parse(Promise.resolve('aaa'))).toEqualTypeOf<Promise<any>>();
});

test('input and output are inferred from the value shape', () => {
  const shape = new PromiseShape(new StringShape().convert(parseFloat));

  expectTypeOf(shape['$inferInput']).toEqualTypeOf<Promise<string>>();

  expectTypeOf(shape['$inferOutput']).toEqualTypeOf<Promise<number>>();

  // A promise of a promise is a promise
  expectTypeOf(new PromiseShape(promiseShape)['$inferOutput']).toEqualTypeOf<Promise<string>>();
});

test('coerce', () => {
  expectTypeOf(promiseShape.coerce()).toEqualTypeOf<PromiseShape<StringShape>>();

  expectTypeOf(new PromiseShape(null).coerce()).toEqualTypeOf<PromiseShape<null>>();
});

test('deepPartial', () => {
  expectTypeOf(promiseShape.deepPartial()['$inferOutput']).toEqualTypeOf<Promise<string | undefined>>();

  expectTypeOf(
    new PromiseShape(new ObjectShape({ aaa: new StringShape() }, null)).deepPartial()['$inferOutput']
  ).toEqualTypeOf<Promise<{ aaa?: string } | undefined>>();

  expectTypeOf(new PromiseShape(null).deepPartial()).toEqualTypeOf<PromiseShape<null>>();

  expectTypeOf<ReturnType<PromiseShape<any>['deepPartial']>>().toEqualTypeOf<PromiseShape<any>>();
});

test('a promise shape is assignable to a promise shape of a wider shape', () => {
  expectTypeOf(promiseShape).toExtend<PromiseShape<AnyShape | null>>();

  expectTypeOf(promiseShape).toExtend<PromiseShape<Shape<string>>>();

  expectTypeOf(promiseShape).toExtend<Shape<Promise<string>>>();

  expectTypeOf(new PromiseShape(null)).toExtend<PromiseShape<AnyShape | null>>();

  expectTypeOf(promiseShape).not.toExtend<PromiseShape<NumberShape>>();

  expectTypeOf(promiseShape).not.toExtend<PromiseShape<null>>();
});
