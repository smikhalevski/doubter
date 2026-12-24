import { describe, measure, test } from 'toofast';
import { Ajv } from 'ajv';
import * as zod from 'zod';
import * as doubter from '../../../lib/index.js';
import { createInputs } from './utils.js';

describe('set(number())', () => {
  const nextValue = createInputs(() => new Set([111, 222]));
  // Ajv cannot validate a Set
  const nextArray = createInputs(() => [111, 222]);

  test('Ajv (array of unique items)', () => {
    const ajv = new Ajv();

    const schema = {
      $id: 'test',
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'array',
      items: {
        type: 'number',
      },
      uniqueItems: true,
    };

    const validate = ajv.compile(schema);

    measure(() => validate(nextArray()));
  });

  test('zod', () => {
    const type = zod.set(zod.number());

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(zod.set(zod.number()));

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.set(doubter.number());

    measure(() => shape.parse(nextValue()));
  });
});
