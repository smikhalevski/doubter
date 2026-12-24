import { describe, measure, test } from 'toofast';
import * as valita from '@badrap/valita';
import { Ajv } from 'ajv';
import * as myzod from 'myzod';
import * as zod from 'zod';
import * as doubter from '../../../lib/index.js';
import { createInputs } from './utils.js';

describe('object({ foo: string(), bar: number() })', () => {
  const nextValue = createInputs(() => ({
    foo: 'aaa',
    bar: 111,
  }));

  test('Ajv', () => {
    const ajv = new Ajv();

    const schema = {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      properties: {
        foo: { type: 'string' },
        bar: { type: 'number' },
      },
      required: ['foo', 'bar'],
    };

    const validate = ajv.compile(schema);

    measure(() => validate(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.object({
      foo: doubter.string(),
      bar: doubter.number(),
    });

    measure(() => shape.parse(nextValue()));
  });

  test('zod', () => {
    const type = zod
      .object({
        foo: zod.string(),
        bar: zod.number(),
      })
      .loose();

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(
      zod
        .object({
          foo: zod.string(),
          bar: zod.number(),
        })
        .loose()
    );

    measure(() => type.parse(nextValue()));
  });

  test('myzod', () => {
    const type = myzod.object(
      {
        foo: myzod.string(),
        bar: myzod.number(),
      },
      { allowUnknown: true }
    );

    measure(() => type.parse(nextValue()));
  });

  test('valita', () => {
    const type = valita.object({
      foo: valita.string(),
      bar: valita.number(),
    });

    const options = { mode: 'passthrough' };

    measure(() => type.parse(nextValue(), options));
  });
});

describe('object({ foo: string() }).rest(string())', () => {
  const nextValue = createInputs(() => ({
    foo: 'aaa',
    bar: 'bbb',
  }));

  test('Ajv', () => {
    const ajv = new Ajv();

    const schema = {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      properties: {
        foo: { type: 'string' },
      },
      required: ['foo'],
      additionalProperties: { type: 'string' },
    };

    const validate = ajv.compile(schema);

    measure(() => validate(nextValue()));
  });

  test('zod', () => {
    const type = zod
      .object({
        foo: zod.string(),
      })
      .catchall(zod.string());

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(
      zod
        .object({
          foo: zod.string(),
        })
        .catchall(zod.string())
    );

    measure(() => type.parse(nextValue()));
  });

  test('valita', () => {
    const type = valita
      .object({
        foo: valita.string(),
      })
      .rest(valita.string());

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter
      .object({
        foo: doubter.string(),
      })
      .rest(doubter.string());

    measure(() => shape.parse(nextValue()));
  });
});

describe('object({ foo: string(), bar: number() }).exact()', () => {
  const nextValue = createInputs(() => ({
    foo: 'aaa',
    bar: 111,
  }));

  test('Ajv', () => {
    const ajv = new Ajv();

    const schema = {
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      properties: {
        foo: { type: 'string' },
        bar: { type: 'number' },
      },
      required: ['foo', 'bar'],
      additionalProperties: false,
    };

    const validate = ajv.compile(schema);

    measure(() => validate(nextValue()));
  });

  test('zod', () => {
    const type = zod
      .object({
        foo: zod.string(),
        bar: zod.number(),
      })
      .strict();

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(
      zod
        .object({
          foo: zod.string(),
          bar: zod.number(),
        })
        .strict()
    );

    measure(() => type.parse(nextValue()));
  });

  test('myzod', () => {
    const type = myzod.object({
      foo: myzod.string(),
      bar: myzod.number(),
    });

    measure(() => type.parse(nextValue()));
  });

  test('valita', () => {
    const type = valita.object({
      foo: valita.string(),
      bar: valita.number(),
    });

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter
      .object({
        foo: doubter.string(),
        bar: doubter.number(),
      })
      .exact();

    measure(() => shape.parse(nextValue()));
  });
});
