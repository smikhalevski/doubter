import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.js';

class TestClass {
  aaa = 111;
}

abstract class AbstractTestClass {
  abstract bbb: string;
}

test('expected types', () => {
  expectTypeOf(d.instanceOf(TestClass)).toEqualTypeOf<d.InstanceShape<typeof TestClass>>();

  expectTypeOf(d.instanceOf(TestClass)['$inferOutput']).toEqualTypeOf<TestClass>();

  expectTypeOf(d.instanceOf(Date)['$inferOutput']).toEqualTypeOf<Date>();
});

test('an abstract class', () => {
  expectTypeOf(d.instanceOf(AbstractTestClass)).toEqualTypeOf<d.InstanceShape<typeof AbstractTestClass>>();

  expectTypeOf(d.instanceOf(AbstractTestClass)['$inferInput']).toEqualTypeOf<AbstractTestClass>();

  expectTypeOf(d.instanceOf(AbstractTestClass)['$inferOutput']).toEqualTypeOf<AbstractTestClass>();
});
