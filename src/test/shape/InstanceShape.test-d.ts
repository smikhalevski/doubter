import { expectTypeOf, test } from 'vitest';
import type { AnyShape, Shape } from '../../main/index.ts';
import { InstanceShape } from '../../main/index.ts';

class TestClass {
  aaa = 111;
}

class TestSubclass extends TestClass {
  bbb = 222;
}

abstract class AbstractTestClass {
  abstract ccc: string;
}

test('InstanceShape', () => {
  const instanceShape = new InstanceShape(TestClass);

  expectTypeOf(instanceShape).toEqualTypeOf<InstanceShape<typeof TestClass>>();

  expectTypeOf(instanceShape['$inferInput']).toEqualTypeOf<TestClass>();

  expectTypeOf(instanceShape['$inferOutput']).toEqualTypeOf<TestClass>();

  expectTypeOf(instanceShape.ctor).toEqualTypeOf<typeof TestClass>();

  expectTypeOf(new InstanceShape(Date)['$inferOutput']).toEqualTypeOf<Date>();

  expectTypeOf(new InstanceShape(Map<string, number>)['$inferOutput']).toEqualTypeOf<Map<string, number>>();
});

test('an abstract class', () => {
  expectTypeOf(new InstanceShape(AbstractTestClass)['$inferInput']).toEqualTypeOf<AbstractTestClass>();

  expectTypeOf(new InstanceShape(AbstractTestClass)['$inferOutput']).toEqualTypeOf<AbstractTestClass>();
});

test('an instance shape is assignable to an instance shape of a superclass', () => {
  expectTypeOf<InstanceShape<typeof TestSubclass>>().toExtend<InstanceShape<typeof TestClass>>();

  expectTypeOf<InstanceShape<typeof TestSubclass>>().toExtend<Shape<TestClass>>();

  expectTypeOf<InstanceShape<typeof TestSubclass>>().toExtend<AnyShape>();

  expectTypeOf<InstanceShape<typeof TestClass>>().not.toExtend<InstanceShape<typeof TestSubclass>>();
});
