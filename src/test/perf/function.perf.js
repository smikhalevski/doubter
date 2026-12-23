import { describe, measure, test } from 'toofast';
import * as zod from 'zod';
import * as doubter from '../../../lib/index.js';

describe('fn([number(), number()]).ensure(…)', () => {
  test('zod', () => {
    const fn = zod.function({ input: [zod.number(), zod.number()] }).implement((a, b) => a + b);

    measure(() => {
      fn(1, 2);
    });
  });

  test('zod aot', () => {
    const fn = zod.function({ input: zod.compile(zod.tuple([zod.number(), zod.number()])) }).implement((a, b) => a + b);

    measure(() => {
      fn(1, 2);
    });
  });

  test('doubter', () => {
    const fn = doubter.fn([doubter.number(), doubter.number()]).ensure((a, b) => a + b);

    measure(() => {
      fn(1, 2);
    });
  });
});
