import { expect, test, vi } from 'vitest';
import * as d from '../../main/index.js';
// Runs shape tests without runtime code evaluation
import '../shape/ArrayShape.test.js';
import '../shape/BigIntShape.test.js';
import '../shape/BooleanShape.test.js';
import '../shape/ConstShape.test.js';
import '../shape/DateShape.test.js';
import '../shape/EnumShape.test.js';
import '../shape/FunctionShape.test.js';
import '../shape/InstanceShape.test.js';
import '../shape/IntersectionShape.test.js';
import '../shape/LazyShape.test.js';
import '../shape/MapShape.test.js';
import '../shape/NeverShape.test.js';
import '../shape/NumberShape.test.js';
import '../shape/ObjectShape.test.js';
import '../shape/PromiseShape.test.js';
import '../shape/ReadonlyShape.test.js';
import '../shape/RecordShape.test.js';
import '../shape/SetShape.test.js';
import '../shape/Shape.test.js';
import '../shape/StringShape.test.js';
import '../shape/SymbolShape.test.js';
import '../shape/UnionShape.test.js';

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
