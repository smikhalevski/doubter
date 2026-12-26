import { expect, test, vi } from 'vitest';
import * as d from '../../main/index.ts';
// Runs shape tests without runtime code evaluation
import '../shape/ArrayShape.test.ts';
import '../shape/BigIntShape.test.ts';
import '../shape/BooleanShape.test.ts';
import '../shape/ConstShape.test.ts';
import '../shape/DateShape.test.ts';
import '../shape/EnumShape.test.ts';
import '../shape/FunctionShape.test.ts';
import '../shape/InstanceShape.test.ts';
import '../shape/IntersectionShape.test.ts';
import '../shape/LazyShape.test.ts';
import '../shape/MapShape.test.ts';
import '../shape/NeverShape.test.ts';
import '../shape/NumberShape.test.ts';
import '../shape/ObjectShape.test.ts';
import '../shape/PromiseShape.test.ts';
import '../shape/ReadonlyShape.test.ts';
import '../shape/RecordShape.test.ts';
import '../shape/SetShape.test.ts';
import '../shape/Shape.test.ts';
import '../shape/StringShape.test.ts';
import '../shape/SymbolShape.test.ts';
import '../shape/UnionShape.test.ts';

vi.hoisted(() => {
  const { Function } = globalThis;

  // Fails the check that is done when the plugin is loaded
  globalThis.Function = function () {
    globalThis.Function = Function;
    throw new EvalError();
  } as unknown as FunctionConstructor;
});

test('does not compile shapes if code evaluation is not supported', () => {
  const shape = d.object({ key1: d.string() });

  expect(shape['_applyRestUnchecked'].name).toBe('_applyRestUnchecked');
  expect(shape.parse({ key1: 'aaa' })).toEqual({ key1: 'aaa' });
});
