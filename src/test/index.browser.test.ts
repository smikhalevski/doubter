import { expect, test } from 'vitest';
import * as d from '../main/index.browser.js';

test('does not compile shapes', () => {
  const shape = d.object({ key1: d.string().min(2) });

  expect(shape['_applyRestUnchecked'].name).toBe('_applyRestUnchecked');
  expect(shape.parse({ key1: 'aaa' })).toEqual({ key1: 'aaa' });
});
