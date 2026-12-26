import { expectTypeOf, test } from 'vitest';
import type { AnyShape, NumberShape, Shape } from '../../main/index.ts';
import { ArrayShape, LazyShape, ObjectShape, StringShape } from '../../main/index.ts';

const lazyShape = new LazyShape(
  () => new StringShape(),
  value => value
);

const lazyObjectShape = new LazyShape(
  () => new ObjectShape({ aaa: new StringShape().convert(parseFloat) }, null),
  value => value
);

test('LazyShape', () => {
  expectTypeOf(lazyShape).toEqualTypeOf<LazyShape<StringShape, string>>();

  expectTypeOf(lazyShape['$inferInput']).toEqualTypeOf<string>();

  expectTypeOf(lazyShape['$inferOutput']).toEqualTypeOf<string>();

  expectTypeOf(lazyShape.providedShape).toEqualTypeOf<StringShape>();

  expectTypeOf(lazyShape.shapeProvider).toEqualTypeOf<() => StringShape>();

  // The pointer provider receives the input
  new LazyShape(
    () => new StringShape().convert(parseFloat),
    value => {
      expectTypeOf(value).toEqualTypeOf<string>();

      return value;
    }
  );
});

test('the pointer is a part of the output', () => {
  expectTypeOf<LazyShape<Shape<string, number>, string>['$inferInput']>().toEqualTypeOf<string>();

  expectTypeOf<LazyShape<Shape<string, number>, string>['$inferOutput']>().toEqualTypeOf<string | number>();

  expectTypeOf(lazyObjectShape['$inferInput']).toEqualTypeOf<{ aaa: string }>();

  expectTypeOf(lazyObjectShape['$inferOutput']).toEqualTypeOf<{ aaa: string } | { aaa: number }>();
});

test('circular', () => {
  expectTypeOf(lazyShape.circular(111)).toEqualTypeOf<LazyShape<StringShape, 111>>();

  expectTypeOf(lazyShape.circular(111)['$inferOutput']).toEqualTypeOf<string | 111>();

  expectTypeOf(lazyObjectShape.circular(111)['$inferOutput']).toEqualTypeOf<{ aaa: number } | 111>();

  expectTypeOf(
    lazyObjectShape.circular(value => {
      expectTypeOf(value).toEqualTypeOf<{ aaa: string }>();

      return 111;
    })['$inferOutput']
  ).toEqualTypeOf<{ aaa: number } | 111>();
});

test('deepPartial', () => {
  expectTypeOf(lazyObjectShape.deepPartial()['$inferInput']).toEqualTypeOf<{ aaa?: string }>();

  expectTypeOf(lazyObjectShape.deepPartial()['$inferOutput']).toEqualTypeOf<{ aaa?: string } | { aaa?: number }>();

  expectTypeOf(lazyObjectShape.deepPartial().providedShape['$inferOutput']).toEqualTypeOf<{ aaa?: number }>();

  // The pointer isn't preserved
  expectTypeOf(lazyObjectShape.circular(111).deepPartial()['$inferOutput']).toEqualTypeOf<
    { aaa?: string } | { aaa?: number }
  >();

  expectTypeOf(lazyShape.deepPartial()).toEqualTypeOf<LazyShape<StringShape, string>>();
});

test('a recursive shape', () => {
  interface Tree {
    children?: Tree[];
  }

  const treeShape: Shape<Tree> = new LazyShape(
    () => new ObjectShape({ children: new ArrayShape<[], Shape<Tree>>([], treeShape).optional() }, null),
    value => value
  );

  expectTypeOf(treeShape.parse({})).toEqualTypeOf<Tree>();
});

test('a lazy shape is assignable to a lazy shape of a wider shape', () => {
  expectTypeOf(lazyShape).toExtend<LazyShape<Shape<string>, string>>();

  expectTypeOf(lazyShape).toExtend<LazyShape<AnyShape, unknown>>();

  expectTypeOf(lazyShape).toExtend<LazyShape<AnyShape, any>>();

  expectTypeOf(lazyShape).toExtend<Shape<string>>();

  expectTypeOf(lazyObjectShape).toExtend<LazyShape<AnyShape, unknown>>();

  expectTypeOf(lazyShape).not.toExtend<LazyShape<NumberShape, string>>();

  expectTypeOf(lazyShape).not.toExtend<LazyShape<StringShape, number>>();
});
