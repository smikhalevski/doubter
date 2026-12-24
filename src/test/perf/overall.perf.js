import { describe, measure, test } from 'toofast';
import * as valita from '@badrap/valita';
import { Ajv } from 'ajv';
import * as myzod from 'myzod';
import * as valibot from 'valibot';
import * as zod from 'zod';
import * as doubter from '../../../lib/index.js';
import { createInputs } from './utils.js';

describe('Overall', () => {
  // All libraries report every issue: Ajv and myzod stop at the first one by default
  const createOverallTests = (isSuccessMeasureEnabled, isFailureMeasureEnabled) => {
    const nextValidValue = createInputs(() => ({
      a1: [1, 2, 3],
      a2: 'foo',
      a3: false,
      a4: {
        a41: 'bar',
        a42: 3.1415,
      },
    }));

    const nextInvalidValue = createInputs(() => ({
      a1: [1, 2, '3'],
      a2: 0xf00,
      a3: false,
      a4: {
        a41: 'bar',
        a42: '3.1415',
      },
    }));

    describe('Loose validation', () => {
      test('doubter', () => {
        const shape = doubter.object({
          a1: doubter.array(doubter.number().int()),
          a2: doubter.string().min(3),
          a3: doubter.boolean(),
          a4: doubter.object({
            a41: doubter.enum(['foo', 'bar']),
            a42: doubter.number(),
          }),
        });

        if (isSuccessMeasureEnabled) {
          measure(() => shape.parse(nextValidValue()));
        }

        if (isFailureMeasureEnabled) {
          measure(() => shape.try(nextInvalidValue()));
        }
      });

      test('Ajv', () => {
        const ajv = new Ajv({ allErrors: true });

        const schema = {
          $id: 'test',
          $schema: 'http://json-schema.org/draft-07/schema#',
          type: 'object',
          properties: {
            a1: {
              type: 'array',
              items: {
                type: 'integer',
              },
            },
            a2: {
              type: 'string',
              minLength: 3,
            },
            a3: {
              type: 'boolean',
            },
            a4: {
              type: 'object',
              properties: {
                a41: {
                  enum: ['foo', 'bar'],
                },
                a42: {
                  type: 'number',
                },
              },
              required: ['a41', 'a42'],
            },
          },
          required: ['a1', 'a2', 'a3', 'a4'],
        };

        const validate = ajv.compile(schema);

        if (isSuccessMeasureEnabled) {
          measure(() => validate(nextValidValue()));
        }

        if (isFailureMeasureEnabled) {
          measure(() => validate(nextInvalidValue()));
        }
      });

      test('zod', () => {
        const type = zod
          .object({
            a1: zod.array(zod.number().int()),
            a2: zod.string().min(3),
            a3: zod.boolean(),
            a4: zod
              .object({
                a41: zod.enum(['foo', 'bar']),
                a42: zod.number(),
              })
              .loose(),
          })
          .loose();

        if (isSuccessMeasureEnabled) {
          measure(() => type.parse(nextValidValue()));
        }

        if (isFailureMeasureEnabled) {
          measure(() => type.safeParse(nextInvalidValue()));
        }
      });

      test('zod aot', () => {
        const type = zod.compile(
          zod
            .object({
              a1: zod.array(zod.number().int()),
              a2: zod.string().min(3),
              a3: zod.boolean(),
              a4: zod
                .object({
                  a41: zod.enum(['foo', 'bar']),
                  a42: zod.number(),
                })
                .loose(),
            })
            .loose()
        );

        if (isSuccessMeasureEnabled) {
          measure(() => type.parse(nextValidValue()));
        }

        if (isFailureMeasureEnabled) {
          measure(() => type.safeParse(nextInvalidValue()));
        }
      });

      test('myzod', () => {
        const type = myzod.object(
          {
            a1: myzod.array(myzod.number().withPredicate(Number.isInteger)),
            a2: myzod.string().min(3),
            a3: myzod.boolean(),
            a4: myzod.object(
              {
                a41: myzod.enum(['foo', 'bar']),
                a42: myzod.number(),
              },
              { allowUnknown: true, collectErrors: true }
            ),
          },
          { allowUnknown: true, collectErrors: true }
        );

        if (isSuccessMeasureEnabled) {
          measure(() => type.parse(nextValidValue()));
        }

        if (isFailureMeasureEnabled) {
          measure(() => type.try(nextInvalidValue()));
        }
      });

      test('valita', () => {
        const type = valita.object({
          a1: valita.array(valita.number().assert(Number.isInteger)),
          a2: valita.string().assert(value => value.length >= 3),
          a3: valita.boolean(),
          a4: valita.object({
            a41: valita.union(valita.literal('foo'), valita.literal('bar')),
            a42: valita.number(),
          }),
        });

        const options = { mode: 'passthrough' };

        if (isSuccessMeasureEnabled) {
          measure(() => type.parse(nextValidValue(), options));
        }

        if (isFailureMeasureEnabled) {
          measure(() => type.try(nextInvalidValue(), options).issues);
        }
      });

      test('valibot', () => {
        const schema = valibot.looseObject({
          a1: valibot.array(valibot.pipe(valibot.number(), valibot.integer())),
          a2: valibot.pipe(valibot.string(), valibot.minLength(3)),
          a3: valibot.boolean(),
          a4: valibot.looseObject({
            a41: valibot.picklist(['foo', 'bar']),
            a42: valibot.number(),
          }),
        });

        if (isSuccessMeasureEnabled) {
          measure(() => valibot.parse(schema, nextValidValue()));
        }

        if (isFailureMeasureEnabled) {
          measure(() => valibot.safeParse(schema, nextInvalidValue()));
        }
      });
    });

    describe('Strict validation', () => {
      test('doubter', () => {
        const shape = doubter
          .object({
            a1: doubter.array(doubter.number().int()),
            a2: doubter.string().min(3),
            a3: doubter.boolean(),
            a4: doubter
              .object({
                a41: doubter.enum(['foo', 'bar']),
                a42: doubter.number(),
              })
              .exact(),
          })
          .exact();

        if (isSuccessMeasureEnabled) {
          measure(() => shape.parse(nextValidValue()));
        }

        if (isFailureMeasureEnabled) {
          measure(() => shape.try(nextInvalidValue()));
        }
      });

      test('Ajv', () => {
        const ajv = new Ajv({ allErrors: true });

        const schema = {
          $id: 'test',
          $schema: 'http://json-schema.org/draft-07/schema#',
          type: 'object',
          properties: {
            a1: {
              type: 'array',
              items: {
                type: 'integer',
              },
            },
            a2: {
              type: 'string',
              minLength: 3,
            },
            a3: {
              type: 'boolean',
            },
            a4: {
              type: 'object',
              properties: {
                a41: {
                  enum: ['foo', 'bar'],
                },
                a42: {
                  type: 'number',
                },
              },
              required: ['a41', 'a42'],
              additionalProperties: false,
            },
          },
          required: ['a1', 'a2', 'a3', 'a4'],
          additionalProperties: false,
        };

        const validate = ajv.compile(schema);

        if (isSuccessMeasureEnabled) {
          measure(() => validate(nextValidValue()));
        }

        if (isFailureMeasureEnabled) {
          measure(() => validate(nextInvalidValue()));
        }
      });

      test('zod', () => {
        const type = zod
          .object({
            a1: zod.array(zod.number().int()),
            a2: zod.string().min(3),
            a3: zod.boolean(),
            a4: zod
              .object({
                a41: zod.enum(['foo', 'bar']),
                a42: zod.number(),
              })
              .strict(),
          })
          .strict();

        if (isSuccessMeasureEnabled) {
          measure(() => type.parse(nextValidValue()));
        }

        if (isFailureMeasureEnabled) {
          measure(() => type.safeParse(nextInvalidValue()));
        }
      });

      test('zod aot', () => {
        const type = zod.compile(
          zod
            .object({
              a1: zod.array(zod.number().int()),
              a2: zod.string().min(3),
              a3: zod.boolean(),
              a4: zod
                .object({
                  a41: zod.enum(['foo', 'bar']),
                  a42: zod.number(),
                })
                .strict(),
            })
            .strict()
        );

        if (isSuccessMeasureEnabled) {
          measure(() => type.parse(nextValidValue()));
        }

        if (isFailureMeasureEnabled) {
          measure(() => type.safeParse(nextInvalidValue()));
        }
      });

      test('myzod', () => {
        const type = myzod.object(
          {
            a1: myzod.array(myzod.number().withPredicate(Number.isInteger)),
            a2: myzod.string().min(3),
            a3: myzod.boolean(),
            a4: myzod.object(
              {
                a41: myzod.enum(['foo', 'bar']),
                a42: myzod.number(),
              },
              { collectErrors: true }
            ),
          },
          { collectErrors: true }
        );

        if (isSuccessMeasureEnabled) {
          measure(() => type.parse(nextValidValue()));
        }

        if (isFailureMeasureEnabled) {
          measure(() => type.try(nextInvalidValue()));
        }
      });

      test('valita', () => {
        const type = valita.object({
          a1: valita.array(valita.number().assert(Number.isInteger)),
          a2: valita.string().assert(value => value.length >= 3),
          a3: valita.boolean(),
          a4: valita.object({
            a41: valita.union(valita.literal('foo'), valita.literal('bar')),
            a42: valita.number(),
          }),
        });

        if (isSuccessMeasureEnabled) {
          measure(() => type.parse(nextValidValue()));
        }

        if (isFailureMeasureEnabled) {
          measure(() => type.try(nextInvalidValue()).issues);
        }
      });

      test('valibot', () => {
        const schema = valibot.strictObject({
          a1: valibot.array(valibot.pipe(valibot.number(), valibot.integer())),
          a2: valibot.pipe(valibot.string(), valibot.minLength(3)),
          a3: valibot.boolean(),
          a4: valibot.strictObject({
            a41: valibot.picklist(['foo', 'bar']),
            a42: valibot.number(),
          }),
        });

        if (isSuccessMeasureEnabled) {
          measure(() => valibot.parse(schema, nextValidValue()));
        }

        if (isFailureMeasureEnabled) {
          measure(() => valibot.safeParse(schema, nextInvalidValue()));
        }
      });
    });
  };

  describe('Mixed path (50% success, 50% failure)', () => createOverallTests(true, true));

  describe('Success path', () => createOverallTests(true, false));

  describe('Failure path', () => createOverallTests(false, true));
});

describe('https://moltar.github.io/typescript-runtime-type-benchmarks/', () => {
  const nextValue = createInputs(() => ({
    a1: 1,
    a2: -1,
    a3: Number.MAX_VALUE,
    a4: 'foo',
    a5: 'bar',
    a6: true,
    a7: {
      a71: 'baz',
      a72: 1,
      a73: false,
    },
  }));

  describe('Loose validation', () => {
    test('Ajv', () => {
      const ajv = new Ajv();

      const schema = {
        $id: 'test',
        $schema: 'http://json-schema.org/draft-07/schema#',
        type: 'object',
        properties: {
          a1: {
            type: 'number',
          },
          a2: {
            type: 'number',
          },
          a3: {
            type: 'number',
          },
          a4: {
            type: 'string',
          },
          a5: {
            type: 'string',
          },
          a6: {
            type: 'boolean',
          },
          a7: {
            type: 'object',
            properties: {
              a71: {
                type: 'string',
              },
              a72: {
                type: 'number',
              },
              a73: {
                type: 'boolean',
              },
            },
            required: ['a71', 'a72', 'a73'],
          },
        },
        required: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'],
      };

      const validate = ajv.compile(schema);

      measure(() => validate(nextValue()));
    });

    test('zod', () => {
      const type = zod
        .object({
          a1: zod.number(),
          a2: zod.number(),
          a3: zod.number(),
          a4: zod.string(),
          a5: zod.string(),
          a6: zod.boolean(),
          a7: zod
            .object({
              a71: zod.string(),
              a72: zod.number(),
              a73: zod.boolean(),
            })
            .loose(),
        })
        .loose();

      measure(() => type.parse(nextValue()));
    });

    test('zod aot', () => {
      const type = zod.compile(
        zod
          .object({
            a1: zod.number(),
            a2: zod.number(),
            a3: zod.number(),
            a4: zod.string(),
            a5: zod.string(),
            a6: zod.boolean(),
            a7: zod
              .object({
                a71: zod.string(),
                a72: zod.number(),
                a73: zod.boolean(),
              })
              .loose(),
          })
          .loose()
      );

      measure(() => type.parse(nextValue()));
    });

    test('myzod', () => {
      const type = myzod.object(
        {
          a1: myzod.number(),
          a2: myzod.number(),
          a3: myzod.number(),
          a4: myzod.string(),
          a5: myzod.string(),
          a6: myzod.boolean(),
          a7: myzod.object(
            {
              a71: myzod.string(),
              a72: myzod.number(),
              a73: myzod.boolean(),
            },
            { allowUnknown: true }
          ),
        },
        { allowUnknown: true }
      );

      measure(() => type.parse(nextValue()));
    });

    test('valita', () => {
      const type = valita.object({
        a1: valita.number(),
        a2: valita.number(),
        a3: valita.number(),
        a4: valita.string(),
        a5: valita.string(),
        a6: valita.boolean(),
        a7: valita.object({
          a71: valita.string(),
          a72: valita.number(),
          a73: valita.boolean(),
        }),
      });

      const options = { mode: 'passthrough' };

      measure(() => type.parse(nextValue(), options));
    });

    test('valibot', () => {
      const schema = valibot.looseObject({
        a1: valibot.number(),
        a2: valibot.number(),
        a3: valibot.number(),
        a4: valibot.string(),
        a5: valibot.string(),
        a6: valibot.boolean(),
        a7: valibot.looseObject({
          a71: valibot.string(),
          a72: valibot.number(),
          a73: valibot.boolean(),
        }),
      });

      measure(() => valibot.parse(schema, nextValue()));
    });

    test('doubter', () => {
      const shape = doubter.object({
        a1: doubter.number(),
        a2: doubter.number(),
        a3: doubter.number(),
        a4: doubter.string(),
        a5: doubter.string(),
        a6: doubter.boolean(),
        a7: doubter.object({
          a71: doubter.string(),
          a72: doubter.number(),
          a73: doubter.boolean(),
        }),
      });

      measure(() => shape.parse(nextValue()));
    });
  });

  describe('Strict validation', () => {
    test('Ajv', () => {
      const ajv = new Ajv();

      const schema = {
        $id: 'test',
        $schema: 'http://json-schema.org/draft-07/schema#',
        type: 'object',
        properties: {
          a1: {
            type: 'number',
          },
          a2: {
            type: 'number',
          },
          a3: {
            type: 'number',
          },
          a4: {
            type: 'string',
          },
          a5: {
            type: 'string',
          },
          a6: {
            type: 'boolean',
          },
          a7: {
            type: 'object',
            properties: {
              a71: {
                type: 'string',
              },
              a72: {
                type: 'number',
              },
              a73: {
                type: 'boolean',
              },
            },
            required: ['a71', 'a72', 'a73'],
            additionalProperties: false,
          },
        },
        required: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'],
        additionalProperties: false,
      };

      const validate = ajv.compile(schema);

      measure(() => validate(nextValue()));
    });

    test('zod', () => {
      const type = zod
        .object({
          a1: zod.number(),
          a2: zod.number(),
          a3: zod.number(),
          a4: zod.string(),
          a5: zod.string(),
          a6: zod.boolean(),
          a7: zod
            .object({
              a71: zod.string(),
              a72: zod.number(),
              a73: zod.boolean(),
            })
            .strict(),
        })
        .strict();

      measure(() => type.parse(nextValue()));
    });

    test('zod aot', () => {
      const type = zod.compile(
        zod
          .object({
            a1: zod.number(),
            a2: zod.number(),
            a3: zod.number(),
            a4: zod.string(),
            a5: zod.string(),
            a6: zod.boolean(),
            a7: zod
              .object({
                a71: zod.string(),
                a72: zod.number(),
                a73: zod.boolean(),
              })
              .strict(),
          })
          .strict()
      );

      measure(() => type.parse(nextValue()));
    });

    test('myzod', () => {
      const type = myzod.object({
        a1: myzod.number(),
        a2: myzod.number(),
        a3: myzod.number(),
        a4: myzod.string(),
        a5: myzod.string(),
        a6: myzod.boolean(),
        a7: myzod.object({
          a71: myzod.string(),
          a72: myzod.number(),
          a73: myzod.boolean(),
        }),
      });

      measure(() => type.parse(nextValue()));
    });

    test('valita', () => {
      const type = valita.object({
        a1: valita.number(),
        a2: valita.number(),
        a3: valita.number(),
        a4: valita.string(),
        a5: valita.string(),
        a6: valita.boolean(),
        a7: valita.object({
          a71: valita.string(),
          a72: valita.number(),
          a73: valita.boolean(),
        }),
      });

      measure(() => type.parse(nextValue()));
    });

    test('valibot', () => {
      const schema = valibot.strictObject({
        a1: valibot.number(),
        a2: valibot.number(),
        a3: valibot.number(),
        a4: valibot.string(),
        a5: valibot.string(),
        a6: valibot.boolean(),
        a7: valibot.strictObject({
          a71: valibot.string(),
          a72: valibot.number(),
          a73: valibot.boolean(),
        }),
      });

      measure(() => valibot.parse(schema, nextValue()));
    });

    test('doubter', () => {
      const shape = doubter
        .object({
          a1: doubter.number(),
          a2: doubter.number(),
          a3: doubter.number(),
          a4: doubter.string(),
          a5: doubter.string(),
          a6: doubter.boolean(),
          a7: doubter
            .object({
              a71: doubter.string(),
              a72: doubter.number(),
              a73: doubter.boolean(),
            })
            .exact(),
        })
        .exact();

      measure(() => shape.parse(nextValue()));
    });
  });
});
