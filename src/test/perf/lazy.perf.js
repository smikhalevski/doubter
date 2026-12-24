import { describe, measure, test } from 'toofast';
import * as doubter from '../../../lib/index.js';
import { createInputs } from './utils.js';

describe('lazy(() => object(…))', () => {
  const nextValue = createInputs(() => {
    const value = {};
    value.value = value;
    return value;
  });

  test('doubter', () => {
    const shape = doubter.lazy(() => doubter.object({ value: shape }));

    measure(() => shape.parse(nextValue()));
  });
});
