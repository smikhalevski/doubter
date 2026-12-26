import * as valita from '@badrap/valita';
import { Ajv } from 'ajv';
import * as myzod from 'myzod';
import { describe, measure, test } from 'toofast';
import * as zod from 'zod';
import * as doubter from '../../../lib/index.js';
import { createInputs } from './utils.js';

describe('number()', () => {
  const nextValue = createInputs(() => 4);

  test('Ajv', () => {
    const validate = new Ajv().compile({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'number',
    });

    measure(() => validate(nextValue()));
  });

  test('zod', () => {
    const type = zod.number();

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(zod.number());

    measure(() => type.parse(nextValue()));
  });

  test('myzod', () => {
    const type = myzod.number();

    measure(() => type.parse(nextValue()));
  });

  test('valita', () => {
    const type = valita.number();

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.number();

    measure(() => shape.parse(nextValue()));
  });
});

describe('number().multipleOf(1)', () => {
  const nextValue = createInputs(() => 49);

  test('Ajv', () => {
    const validate = new Ajv().compile({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'number',
      multipleOf: 1,
    });

    measure(() => validate(nextValue()));
  });

  test('zod', () => {
    const type = zod.number().multipleOf(1);

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(zod.number().multipleOf(1));

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.number().multipleOf(1);

    measure(() => shape.parse(nextValue()));
  });
});

describe('number().gte(1).lte(5)', () => {
  const nextValue = createInputs(() => 4);

  test('Ajv', () => {
    const validate = new Ajv().compile({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'number',
      minimum: 1,
      maximum: 5,
    });

    measure(() => validate(nextValue()));
  });

  test('zod', () => {
    const type = zod.number().min(1).max(5);

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(zod.number().min(1).max(5));

    measure(() => type.parse(nextValue()));
  });

  test('myzod', () => {
    const type = myzod.number().min(1).max(5);

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.number().gte(1).lte(5);

    measure(() => shape.parse(nextValue()));
  });
});

describe('number().int()', () => {
  const nextValue = createInputs(() => 4);

  test('Ajv', () => {
    const validate = new Ajv().compile({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'integer',
    });

    measure(() => validate(nextValue()));
  });

  test('zod', () => {
    const type = zod.number().int();

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(zod.number().int());

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.number().int();

    measure(() => shape.parse(nextValue()));
  });
});
