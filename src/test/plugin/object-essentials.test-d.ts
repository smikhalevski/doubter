import { expectTypeOf, test } from 'vitest';
import type { Shape } from '../../main/index.ts';
import { EnumShape, NumberShape, ObjectShape, RecordShape, StringShape } from '../../main/index.ts';

test('keys of an object', () => {
  const objectShape = new ObjectShape({ aaa: new StringShape(), bbb: new NumberShape() }, null);

  expectTypeOf(objectShape.allKeys).parameter(0).toEqualTypeOf<ReadonlyArray<'aaa' | 'bbb'>>();

  expectTypeOf(objectShape.notAllKeys).parameter(0).toEqualTypeOf<ReadonlyArray<'aaa' | 'bbb'>>();

  expectTypeOf(objectShape.orKeys).parameter(0).toEqualTypeOf<ReadonlyArray<'aaa' | 'bbb'>>();

  expectTypeOf(objectShape.xorKeys).parameter(0).toEqualTypeOf<ReadonlyArray<'aaa' | 'bbb'>>();

  expectTypeOf(objectShape.oxorKeys).parameter(0).toEqualTypeOf<ReadonlyArray<'aaa' | 'bbb'>>();

  expectTypeOf(objectShape.notAllKeys(['bbb'])).toEqualTypeOf<
    ObjectShape<{ aaa: StringShape; bbb: NumberShape }, null>
  >();
});

test('keys of a record', () => {
  const recordShape = new RecordShape(new StringShape(), new NumberShape());

  expectTypeOf(recordShape.allKeys).parameter(0).toEqualTypeOf<readonly string[]>();

  expectTypeOf(recordShape.notAllKeys(['bbb'])).toEqualTypeOf<RecordShape<StringShape, NumberShape>>();

  // Keys are inferred from the output of the key shape
  const enumKeyShape = new RecordShape(new EnumShape<'aaa' | 'bbb'>(['aaa', 'bbb']), new NumberShape());

  expectTypeOf(enumKeyShape.allKeys).parameter(0).toEqualTypeOf<ReadonlyArray<'aaa' | 'bbb'>>();

  expectTypeOf(enumKeyShape.notAllKeys).parameter(0).toEqualTypeOf<ReadonlyArray<'aaa' | 'bbb'>>();

  const convertedKeyShape = new RecordShape(
    new StringShape().convert(value => value as 'aaa' | 'bbb'),
    new NumberShape()
  );

  expectTypeOf(convertedKeyShape.notAllKeys).parameter(0).toEqualTypeOf<ReadonlyArray<'aaa' | 'bbb'>>();

  // Any string key
  expectTypeOf<RecordShape<Shape<string>, NumberShape>['notAllKeys']>().parameter(0).toEqualTypeOf<readonly string[]>();
});
