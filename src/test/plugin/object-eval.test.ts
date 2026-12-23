import { expect, test } from 'vitest';
import { ObjectShape, StringShape } from '../../main/core.js';
import '../../main/plugin/object-eval.js';
// Runs ObjectShape tests with runtime code evaluation enabled
import '../shape/ObjectShape.test.js';

test('compiles object shapes that do not have an index signature', () => {
  const shape = new ObjectShape({ key1: new StringShape() }, null);

  // Compiled functions are anonymous
  expect(shape['_applyRestUnchecked'].name).toBe('');
  expect(shape.exact()['_applyRestChecked'].name).toBe('');
  expect(shape.strip()['_applyRestChecked'].name).toBe('');
  expect(shape.rest(new StringShape())['_applyRestChecked'].name).toBe('_applyRestChecked');
});

test('compiles a shape once', () => {
  const shape1 = new ObjectShape({ key1: new StringShape() }, null);
  const shape2 = shape1.exact();

  expect(shape1['_applyRestUnchecked']).toBe(shape1['_applyRestUnchecked']);
  expect(shape2['_applyRestChecked']).toBe(shape2['_applyRestChecked']);
});
