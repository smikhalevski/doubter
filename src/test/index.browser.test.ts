import { expect, test } from 'vitest';
import * as d from '../main/index.browser.ts';

test('does not compile shapes', () => {
  const shape = d.object({ key1: d.string().min(2) });

  expect(shape['_applyShapeKeys'].name).toBe('_applyShapeKeys');
  expect(shape.parse({ key1: 'aaa' })).toEqual({ key1: 'aaa' });
});
