import { describe, measure, test } from 'toofast';
import * as zod from 'zod';
import * as doubter from '../../../lib/index.js';
import { createInputs } from './utils.js';

describe('fn([number(), number()]).ensure(…)', () => {
  const nextValue = createInputs(() => 1);

  test('zod', () => {
    const fn = zod.function({ input: [zod.number(), zod.number()] }).implement((a, b) => a + b);

    measure(() => fn(nextValue(), nextValue()));
  });

  test('zod aot', () => {
    const fn = zod.function({ input: zod.compile(zod.tuple([zod.number(), zod.number()])) }).implement((a, b) => a + b);

    measure(() => fn(nextValue(), nextValue()));
  });

  test('doubter', () => {
    const fn = doubter.fn([doubter.number(), doubter.number()]).ensure((a, b) => a + b);

    measure(() => fn(nextValue(), nextValue()));
  });
});
