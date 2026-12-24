import { describe, measure, test } from 'toofast';
import { inspect } from '../../../lib/utils.js';
import { createInputs } from './utils.js';

describe('inspect', () => {
  const nextValue = createInputs(() => ({
    a1: [1, 2, 3],
    a2: 'foo',
    a3: false,
    a4: {
      a41: 'bar',
      a42: 3.1415,
    },
  }));

  test('inspect(…)', () => {
    measure(() => inspect(nextValue()));
  });

  test('JSON.stringify(…)', () => {
    measure(() => JSON.stringify(nextValue()));
  });
});
