import { describe, measure, test } from 'toofast';
import * as valita from '@badrap/valita';
import { Ajv } from 'ajv';
import * as myzod from 'myzod';
import * as zod from 'zod';
import * as doubter from '../../../lib/index.js';
import { createInputs } from './utils.js';

describe('record(string(), number())', () => {
  const nextValue = createInputs(() => ({ a: 1, b: 2, c: 3 }));

  test('Ajv', () => {
    const validate = new Ajv().compile({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      propertyNames: { type: 'string' },
      additionalProperties: { type: 'number' },
    });

    measure(() => validate(nextValue()));
  });

  test('zod', () => {
    const type = zod.record(zod.string(), zod.number());

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(zod.record(zod.string(), zod.number()));

    measure(() => type.parse(nextValue()));
  });

  test('myzod', () => {
    const type = myzod.record(myzod.number());

    measure(() => type.parse(nextValue()));
  });

  test('valita', () => {
    const type = valita.record(valita.number());

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.record(doubter.string(), doubter.number());

    measure(() => shape.parse(nextValue()));
  });
});
