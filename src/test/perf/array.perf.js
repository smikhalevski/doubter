import * as valita from '@badrap/valita';
import { Ajv } from 'ajv';
import * as myzod from 'myzod';
import { describe, measure, test } from 'toofast';
import * as zod from 'zod';
import * as doubter from '../../../lib/index.js';
import { createInputs } from './utils.js';

describe('array()', () => {
  const nextValue = createInputs(() => [1, 2, 3]);

  test('Ajv', () => {
    const validate = new Ajv().compile({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'array',
    });

    measure(() => validate(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.array();

    measure(() => shape.parse(nextValue()));
  });
});

describe('array(number())', () => {
  const nextValue = createInputs(() => [1, 2, 3]);

  test('Ajv', () => {
    const validate = new Ajv().compile({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'array',
      items: { type: 'number' },
    });

    measure(() => validate(nextValue()));
  });

  test('zod', () => {
    const type = zod.array(zod.number());

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(zod.array(zod.number()));

    measure(() => type.parse(nextValue()));
  });

  test('myzod', () => {
    const type = myzod.array(myzod.number());

    measure(() => type.parse(nextValue()));
  });

  test('valita', () => {
    const type = valita.array(valita.number());

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.array(doubter.number());

    measure(() => shape.parse(nextValue()));
  });
});

describe('array(number()).length(3)', () => {
  const nextValue = createInputs(() => [1, 2, 3]);

  test('Ajv', () => {
    const validate = new Ajv().compile({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'array',
      items: { type: 'number' },
      minItems: 3,
      maxItems: 3,
    });

    measure(() => validate(nextValue()));
  });

  test('zod', () => {
    const type = zod.array(zod.number()).length(3);

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(zod.array(zod.number()).length(3));

    measure(() => type.parse(nextValue()));
  });

  test('myzod', () => {
    const type = myzod.array(myzod.number()).length(3);

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.array(doubter.number()).length(3);

    measure(() => shape.parse(nextValue()));
  });
});

describe('array(number().gte(0).lte(10)).length(3)', () => {
  const nextValue = createInputs(() => [1, 2, 3]);

  test('Ajv', () => {
    const validate = new Ajv().compile({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'array',
      items: {
        type: 'number',
        minimum: 0,
        maximum: 10,
      },
      minItems: 3,
      maxItems: 3,
    });

    measure(() => validate(nextValue()));
  });

  test('zod', () => {
    const type = zod.array(zod.number().min(0).max(10)).length(3);

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(zod.array(zod.number().min(0).max(10)).length(3));

    measure(() => type.parse(nextValue()));
  });

  test('myzod', () => {
    const type = myzod.array(myzod.number().min(0).max(10)).length(3);

    measure(() => type.parse(nextValue()));
  });

  test('valita', () => {
    const type = valita
      .array(
        valita
          .number()
          .assert(v => v >= 0)
          .assert(v => v <= 10)
      )
      .assert(v => v.length === 3);

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.array(doubter.number().gte(0).lte(10)).length(3);

    measure(() => shape.parse(nextValue()));
  });
});

describe('tuple([number(), number()])', () => {
  const nextValue = createInputs(() => [111, 222]);

  test('Ajv', () => {
    const validate = new Ajv().compile({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'array',
      items: [{ type: 'number' }, { type: 'number' }],
      minItems: 2,
      maxItems: 2,
    });

    measure(() => validate(nextValue()));
  });

  test('zod', () => {
    const type = zod.tuple([zod.number(), zod.number()]);

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(zod.tuple([zod.number(), zod.number()]));

    measure(() => type.parse(nextValue()));
  });

  test('myzod', () => {
    const type = myzod.tuple([myzod.number(), myzod.number()]);

    measure(() => type.parse(nextValue()));
  });

  test('valita', () => {
    const type = valita.tuple([valita.number(), valita.number()]);

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.tuple([doubter.number(), doubter.number()]);

    measure(() => shape.parse(nextValue()));
  });
});
