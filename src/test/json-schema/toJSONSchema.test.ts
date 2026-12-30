import { Ajv } from 'ajv';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, test, vi } from 'vitest';
import * as d from '../../main/index.ts';
import type { ToJSONSchemaOptions } from '../../main/json-schema.ts';
import { toJSONSchema, UnrepresentableError } from '../../main/json-schema.ts';

/**
 * Returns the schema without the dialect.
 */
function convert(shape: d.AnyShape, options?: ToJSONSchemaOptions) {
  const { $schema: _$schema, ...schema } = toJSONSchema(shape, options);

  return schema;
}

function convertOutput(shape: d.AnyShape) {
  return convert(shape, { side: 'output' });
}

const ERROR = 'cannot be represented in JSON Schema';

test('returns the schema of the given dialect', () => {
  expect(toJSONSchema(d.string())).toEqual({
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'string',
  });
  expect(toJSONSchema(d.string(), { dialect: 'draft-07' })).toEqual({
    $schema: 'http://json-schema.org/draft-07/schema#',
    type: 'string',
  });
  expect(toJSONSchema(d.string(), { dialect: 'draft-04' })).toEqual({
    $schema: 'http://json-schema.org/draft-04/schema#',
    type: 'string',
  });
  expect(toJSONSchema(d.string(), { dialect: 'openapi-3.0' })).toEqual({ type: 'string' });
});

test('throws if the dialect is unknown', () => {
  expect(() => toJSONSchema(d.string(), { dialect: 'aaa' as any })).toThrow('Unknown JSON Schema dialect: aaa');
  expect(() => toJSONSchema(d.string(), { dialect: 'toString' as any })).toThrow(
    'Unknown JSON Schema dialect: toString'
  );
});

describe('types', () => {
  test('converts primitives', () => {
    expect(convert(d.string())).toEqual({ type: 'string' });
    expect(convert(d.number())).toEqual({ type: 'number' });
    expect(convert(d.int())).toEqual({ type: 'integer' });
    expect(convert(d.boolean())).toEqual({ type: 'boolean' });
    expect(convert(d.null())).toEqual({ type: 'null' });
    expect(convert(d.any())).toEqual({});
    expect(convert(d.unknown())).toEqual({});
    expect(convert(d.never())).toEqual({ not: {} });
    expect(convert(d.undefined())).toEqual({ not: {} });
  });

  test('converts values', () => {
    expect(convert(d.const('aaa'))).toEqual({ type: 'string', const: 'aaa' });
    expect(convert(d.enum(['aaa', 'bbb']))).toEqual({ type: 'string', enum: ['aaa', 'bbb'] });
    expect(convert(d.enum([111]))).toEqual({ type: 'number', const: 111 });
    expect(convert(d.enum(['aaa', null]))).toEqual({ type: ['string', 'null'], enum: ['aaa', null] });
    expect(convert(d.enum(['aaa', 111]))).toEqual({ enum: ['aaa', 111] });
    expect(convert(d.enum(['aaa', 'aaa', 'bbb']))).toEqual({ type: 'string', enum: ['aaa', 'bbb'] });
  });

  test('converts a native enum', () => {
    const source = { AAA: 0, BBB: 1, 0: 'AAA', 1: 'BBB' };

    expect(convert(d.enum(source))).toEqual({ type: 'number', enum: [0, 1] });
  });

  test('converts objects', () => {
    expect(convert(d.object({}))).toEqual({ type: 'object' });
    expect(convert(d.object({ key1: d.string(), key2: d.number().optional(), key3: d.any() }))).toEqual({
      type: 'object',
      properties: { key1: { type: 'string' }, key2: { type: 'number' }, key3: {} },
      required: ['key1'],
    });
  });

  test('converts unknown keys of objects', () => {
    const shape = d.object({ key1: d.string() });
    const schema = { type: 'object', properties: { key1: { type: 'string' } }, required: ['key1'] };

    expect(convert(shape.exact())).toEqual({ ...schema, additionalProperties: false });
    expect(convert(shape.rest(d.number()))).toEqual({ ...schema, additionalProperties: { type: 'number' } });
    expect(convert(shape.strip())).toEqual(schema);
  });

  test('converts an object with the __proto__ key', () => {
    const schema = convert(d.object({ ['__proto__']: d.string() }));

    expect(Object.keys(schema.properties!)).toEqual(['__proto__']);
    expect(schema.required).toEqual(['__proto__']);
  });

  test('converts records', () => {
    expect(convert(d.record(d.number()))).toEqual({ type: 'object', additionalProperties: { type: 'number' } });
    expect(convert(d.record(d.string(), d.number()))).toEqual({
      type: 'object',
      additionalProperties: { type: 'number' },
    });
    expect(convert(d.record(d.enum(['aaa', 'bbb']), d.number()))).toEqual({
      type: 'object',
      propertyNames: { type: 'string', enum: ['aaa', 'bbb'] },
      additionalProperties: { type: 'number' },
    });
  });

  test('ignores checks of record keys that are converted from strings', () => {
    const shape = d.record(d.string().convert(parseFloat).to(d.number().gt(3)), d.boolean());

    expect(convert(shape)).toEqual({ type: 'object', additionalProperties: { type: 'boolean' } });
    expect(convertOutput(shape)).toEqual({ type: 'object', additionalProperties: { type: 'boolean' } });
  });

  test('converts arrays', () => {
    expect(convert(d.array())).toEqual({ type: 'array' });
    expect(convert(d.array(d.string()))).toEqual({ type: 'array', items: { type: 'string' } });
  });

  test('converts tuples', () => {
    expect(convert(d.tuple([d.string(), d.number()]))).toEqual({
      type: 'array',
      prefixItems: [{ type: 'string' }, { type: 'number' }],
      minItems: 2,
      items: false,
    });
    expect(convert(d.tuple([d.string()], d.number()))).toEqual({
      type: 'array',
      prefixItems: [{ type: 'string' }],
      minItems: 1,
      items: { type: 'number' },
    });
    expect(convert(new d.ArrayShape([], null))).toEqual({ type: 'array', maxItems: 0 });
  });

  test('throws the error that has the shape that cannot be represented', () => {
    const shape = d.date();

    let error;
    try {
      toJSONSchema(d.object({ key1: shape }));
    } catch (e) {
      error = e as UnrepresentableError;
    }

    expect(error).toBeInstanceOf(UnrepresentableError);
    expect(error!.name).toBe('UnrepresentableError');
    expect(error!.message).toBe('DateShape cannot be represented in JSON Schema, use the replacer option');
    expect(error!.shape).toBe(shape);
  });

  test('throws if there is no JSON value that describes the shape', () => {
    expect(() => toJSONSchema(d.date())).toThrow('DateShape ' + ERROR);
    expect(() => toJSONSchema(d.bigint())).toThrow('BigIntShape ' + ERROR);
    expect(() => toJSONSchema(d.symbol())).toThrow('SymbolShape ' + ERROR);
    expect(() => toJSONSchema(d.set(d.string()))).toThrow('SetShape ' + ERROR);
    expect(() => toJSONSchema(d.const(111n))).toThrow('ConstShape ' + ERROR);
    expect(() => toJSONSchema(d.enum([{}, 'aaa']))).toThrow('EnumShape ' + ERROR);
    expect(() => toJSONSchema(d.object({ key1: d.array(d.date()) }))).toThrow('DateShape ' + ERROR);
  });
});

describe('unions and intersections', () => {
  test('merges types', () => {
    expect(convert(d.or([d.string(), d.number(), d.null()]))).toEqual({ type: ['string', 'number', 'null'] });
    expect(convert(d.or([d.int(), d.number()]))).toEqual({ type: 'number' });
    expect(convert(d.or([d.string(), d.any()]))).toEqual({});
    expect(convert(d.or([d.string(), d.never()]))).toEqual({ type: 'string' });
    expect(convert(d.or([d.undefined(), d.never()]))).toEqual({ not: {} });
  });

  test('merges values', () => {
    expect(convert(d.or([d.const('aaa'), d.enum(['bbb', 'aaa'])]))).toEqual({ type: 'string', enum: ['aaa', 'bbb'] });
  });

  test('preserves the order of schemas that cannot be merged', () => {
    const shape = d.or([d.string().min(1), d.const('aaa'), d.boolean(), d.array(d.string()), d.const(111), d.number()]);

    expect(convert(shape)).toEqual({
      anyOf: [
        { type: 'string', minLength: 1 },
        { enum: ['aaa', 111] },
        { type: ['boolean', 'number'] },
        { type: 'array', items: { type: 'string' } },
      ],
    });
  });

  test('preserves known values of an open enum', () => {
    expect(convert(d.or([d.enum(['aaa', 'bbb']), d.string()]))).toEqual({
      anyOf: [{ type: 'string', enum: ['aaa', 'bbb'] }, { type: 'string' }],
    });
  });

  test('adds null to a type', () => {
    expect(convert(d.string().min(3).nullable())).toEqual({ type: ['string', 'null'], minLength: 3 });
    expect(convert(d.or([d.null().annotate({ title: 'aaa' }), d.null()]))).toEqual({ type: 'null', title: 'aaa' });
    expect(convert(d.enum(['aaa', 'bbb']).nullable())).toEqual({
      type: ['string', 'null'],
      enum: ['aaa', 'bbb', null],
    });
    expect(convert(d.const('aaa').annotate({ title: 'bbb' }).nullable())).toEqual({
      type: ['string', 'null'],
      enum: ['aaa', null],
      title: 'bbb',
    });
    expect(convert(d.enum(['aaa', null]).annotate({ title: 'bbb' }).nullable())).toEqual({
      type: ['string', 'null'],
      enum: ['aaa', null],
      title: 'bbb',
    });
    expect(convert(d.or([d.enum(['aaa', null]).annotate({ title: 'bbb' }), d.null()]))).toEqual({
      type: ['string', 'null'],
      enum: ['aaa', null],
      title: 'bbb',
    });
  });

  test('does not add null to a schema that constrains it', () => {
    expect(convert(d.string().deny('aaa').nullable())).toEqual({
      anyOf: [{ type: 'string', not: { type: 'string', const: 'aaa' } }, { type: 'null' }],
    });
    expect(convert(d.or([d.string().min(3), d.null().deny(null)]))).toEqual({
      anyOf: [
        { type: 'string', minLength: 3 },
        { type: 'null', not: { type: 'null' } },
      ],
    });
  });

  test('flattens nested unions', () => {
    const shape = d.or([d.object({ key1: d.string() }), d.object({ key2: d.string() })]).nullable();

    expect(convert(shape)).toEqual({
      anyOf: [
        { type: 'object', properties: { key1: { type: 'string' } }, required: ['key1'] },
        { type: 'object', properties: { key2: { type: 'string' } }, required: ['key2'] },
        { type: 'null' },
      ],
    });
  });

  test('converts intersections', () => {
    expect(convert(d.and([d.object({ key1: d.string() }), d.any(), d.record(d.string())]))).toEqual({
      allOf: [
        { type: 'object', properties: { key1: { type: 'string' } }, required: ['key1'] },
        { type: 'object', additionalProperties: { type: 'string' } },
      ],
    });
    expect(convert(d.and([d.string(), d.any()]))).toEqual({ type: 'string' });
    expect(convert(d.and([d.any(), d.any()]))).toEqual({});
  });

  test('requires a property if undefined is not accepted', () => {
    const shape = d.object({
      key1: d.or([d.string(), d.undefined()]),
      key2: d.or([d.undefined(), d.string()]),
      key3: d.or([d.string(), d.number()]),
      key4: d.and([d.any(), d.any()]),
      key5: d.and([d.any(), d.string()]),
      key6: d.and([d.string(), d.any()]),
    });

    expect(convert(shape).required).toEqual(['key3', 'key5', 'key6']);
  });
});

describe('checks', () => {
  test('converts string checks', () => {
    expect(convert(d.string().min(1).min(3).max(9).max(5))).toEqual({ type: 'string', minLength: 3, maxLength: 5 });
    expect(convert(d.string().regex(/^a/))).toEqual({ type: 'string', pattern: '^a' });
    expect(convert(d.string().includes('a.b'))).toEqual({ type: 'string', pattern: 'a\\.b' });
    expect(convert(d.string().startsWith('(a-b'))).toEqual({ type: 'string', pattern: '^\\(a-b' });
    expect(convert(d.string().endsWith('$'))).toEqual({ type: 'string', pattern: '\\$$' });
    expect(convert(d.string().nonBlank())).toEqual({ type: 'string', pattern: '\\S' });
    expect(convert(d.url())).toEqual({ type: 'string', format: 'uri' });
  });

  test('converts repeated checks', () => {
    expect(convert(d.string().regex(/^a/).regex(/b$/).regex(/c/))).toEqual({
      type: 'string',
      pattern: '^a',
      allOf: [{ pattern: 'b$' }, { pattern: 'c' }],
    });
  });

  test('ignores patterns with flags that change what is matched', () => {
    expect(convert(d.string().regex(/^a/i))).toEqual({ type: 'string' });
    expect(convert(d.string().regex(/^a/m))).toEqual({ type: 'string' });
    expect(convert(d.string().regex(/a/y))).toEqual({ type: 'string' });
    expect(convert(d.string().regex(/a/gu))).toEqual({ type: 'string', pattern: 'a' });
  });

  test('converts number checks', () => {
    expect(convert(d.number().gt(1).gte(0).lt(9).lte(10))).toEqual({
      type: 'number',
      exclusiveMinimum: 1,
      minimum: 0,
      exclusiveMaximum: 9,
      maximum: 10,
    });
    expect(convert(d.number().multipleOf(2).multipleOf(3).finite())).toEqual({
      type: 'number',
      multipleOf: 2,
      allOf: [{ multipleOf: 3 }],
    });
    expect(convert(d.number().lt(Infinity))).toEqual({ type: 'number' });
  });

  test('converts array checks', () => {
    expect(convert(d.array(d.string()).min(1).max(3))).toEqual({
      type: 'array',
      items: { type: 'string' },
      minItems: 1,
      maxItems: 3,
    });
    expect(convert(d.array().includes(111))).toEqual({ type: 'array', contains: { type: 'number', const: 111 } });
    expect(convert(d.array().includes(d.string().min(3)))).toEqual({
      type: 'array',
      contains: { type: 'string', minLength: 3 },
    });
  });

  test('ignores included values that cannot be described', () => {
    expect(convert(d.array().includes(111n))).toEqual({ type: 'array' });
    expect(convert(d.array().includes(d.date()))).toEqual({ type: 'array' });
    expect(convert(d.array().includes(d.number().coerce()))).toEqual({ type: 'array' });
    expect(convert(d.array(d.string().convert(parseFloat)).includes(111))).toEqual({
      type: 'array',
      items: { type: 'string' },
    });
  });

  test('converts object checks', () => {
    const shape: d.ObjectShape<any, any> = d.object({});
    const key1Schema = { required: ['key1'] };
    const key2Schema = { required: ['key2'] };
    const allKeysSchema = { required: ['key1', 'key2'] };
    const noKeysSchema = { not: { anyOf: [key1Schema, key2Schema] } };

    expect(convert(shape.minKeyCount(1).maxKeyCount(3))).toEqual({
      type: 'object',
      minProperties: 1,
      maxProperties: 3,
    });
    expect(convert(shape.plain())).toEqual({ type: 'object' });
    expect(convert(shape.allKeys(['key1', 'key2']))).toEqual({ type: 'object', anyOf: [allKeysSchema, noKeysSchema] });
    expect(convert(shape.notAllKeys(['key1', 'key2']))).toEqual({ type: 'object', not: allKeysSchema });
    expect(convert(shape.orKeys(['key1', 'key2']))).toEqual({ type: 'object', anyOf: [key1Schema, key2Schema] });
    expect(convert(shape.xorKeys(['key1', 'key2']))).toEqual({ type: 'object', oneOf: [key1Schema, key2Schema] });
    expect(convert(shape.oxorKeys(['key1', 'key2']))).toEqual({
      type: 'object',
      oneOf: [key1Schema, key2Schema, noKeysSchema],
    });
  });

  test('ignores custom checks', () => {
    expect(convert(d.string().refine(value => value === 'aaa'))).toEqual({ type: 'string' });
    expect(convert(d.string().check(() => []))).toEqual({ type: 'string' });
  });
});

describe('input and output', () => {
  test('converts optional and default values', () => {
    const shape = d.object({ key1: d.string().optional('aaa'), key2: d.string().optional() });

    expect(convert(shape)).toEqual({
      type: 'object',
      properties: { key1: { type: 'string', default: 'aaa' }, key2: { type: 'string' } },
    });
    expect(convertOutput(shape)).toEqual({
      type: 'object',
      properties: { key1: { type: 'string' }, key2: { type: 'string' } },
      required: ['key1'],
    });
  });

  test('adds the default value to the output only if the schema does not describe it', () => {
    expect(convertOutput(d.string().optional(111))).toEqual({
      anyOf: [{ type: 'string' }, { type: 'number', const: 111 }],
    });
    expect(convertOutput(d.string().trim().optional(''))).toEqual({ type: 'string' });
    expect(convertOutput(d.int().coerce().optional(0))).toEqual({ type: 'integer' });
    expect(convertOutput(d.array(d.string()).optional([]))).toEqual({ type: 'array', items: { type: 'string' } });
    expect(convertOutput(d.any().optional(111))).toEqual({});
  });

  test('converts a replaced value', () => {
    expect(convert(d.string().replace('aaa', 111))).toEqual({ type: 'string' });
    expect(convertOutput(d.string().replace('aaa', 111))).toEqual({
      anyOf: [{ type: 'string' }, { type: 'number', const: 111 }],
    });
    expect(convert(d.number().nan(0))).toEqual({ type: 'number' });
    expect(convertOutput(d.number().nan())).toEqual({ type: 'number' });
    expect(convertOutput(d.object({ key1: d.string().nullable(undefined).optional('aaa') }))).toEqual({
      type: 'object',
      properties: { key1: { type: 'string' } },
    });
  });

  test('throws if the output has a value that cannot be described', () => {
    expect(() => convertOutput(d.string().optional(111n))).toThrow('ReplaceShape ' + ERROR);
    expect(() => convertOutput(d.string().catch(() => 'aaa'))).toThrow('CatchShape ' + ERROR);
    expect(() => convertOutput(d.string().convert(parseFloat))).toThrow('ConvertShape ' + ERROR);
  });

  test('converts denied and excluded values', () => {
    expect(convert(d.object({ key1: d.any().nonOptional() })).required).toEqual(['key1']);
    expect(convert(d.string().deny('aaa'))).toEqual({ type: 'string', not: { type: 'string', const: 'aaa' } });
    expect(convert(d.not(d.string()))).toEqual({ not: { type: 'string' } });
    expect(convert(d.object({ key1: d.not(d.undefined()) }))).toEqual({
      type: 'object',
      properties: { key1: {} },
      required: ['key1'],
    });
  });

  test('ignores excluded values that cannot be described exactly', () => {
    expect(convert(d.not(d.string().refine(() => true)))).toEqual({});
    expect(convert(d.not(d.date()))).toEqual({});
    expect(convert(d.string().convert(parseFloat).not(d.const(111)))).toEqual({ type: 'string' });
    expect(convert(d.object({ key1: d.string().optional('aaa').not(d.undefined()) })).required).toBeUndefined();
    // The excluded shape is applied after key2 was stripped
    expect(
      convert(
        d
          .object({ key1: d.string() })
          .strip()
          .not(d.object({ key2: d.number() }))
      )
    ).toEqual({
      type: 'object',
      properties: { key1: { type: 'string' } },
      required: ['key1'],
    });
  });

  test('converts a fallback', () => {
    expect(convert(d.string().catch(111))).toEqual({ type: 'string' });
    expect(convertOutput(d.string().catch(111))).toEqual({
      anyOf: [{ type: 'string' }, { type: 'number', const: 111 }],
    });
    expect(convertOutput(d.string().catch('aaa'))).toEqual({ type: 'string' });
    // The outer shape replaces null after the fallback was described
    expect(convertOutput(d.int().catch('aaa').nullable('bbb'))).toEqual({
      anyOf: [{ type: 'integer' }, { type: 'string', enum: ['aaa', 'bbb'] }],
    });
  });

  test('converts sides of a pipe', () => {
    const shape = d.string().convert(parseFloat).to(d.number().gt(3));

    expect(convert(shape)).toEqual({ type: 'string' });
    expect(convertOutput(shape)).toEqual({ type: 'number', exclusiveMinimum: 3 });
    expect(convert(d.convert(parseFloat).to(d.number()))).toEqual({});
  });

  test('converts the preferred input of coerced shapes', () => {
    expect(convert(d.object({ key1: d.number().coerce() }))).toEqual({
      type: 'object',
      properties: { key1: { type: 'number' } },
      required: ['key1'],
    });
    expect(convert(d.date().coerce())).toEqual({ type: 'string', format: 'date-time' });
    expect(convert(d.bigint().gt(3).multipleOf(2).coerce())).toEqual({
      type: 'integer',
      exclusiveMinimum: 3,
      multipleOf: 2,
    });
    expect(convert(d.set(d.string()).min(1).coerce())).toEqual({
      type: 'array',
      items: { type: 'string' },
      uniqueItems: true,
      minItems: 1,
    });
    expect(convert(d.map(d.string(), d.number()).coerce())).toEqual({
      type: 'array',
      items: { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number' }], minItems: 2, items: false },
    });
    expect(() => convertOutput(d.date().coerce())).toThrow('DateShape ' + ERROR);
  });

  test('converts checks that precede and follow an alteration', () => {
    expect(convert(d.string().min(5).trim().max(9))).toEqual({ type: 'string', minLength: 5, maxLength: 9 });
    expect(convertOutput(d.string().min(5).trim().max(9))).toEqual({ type: 'string', maxLength: 9 });

    const shape = d
      .number()
      .gt(5)
      .alter(value => value * 2)
      .lt(9);

    expect(convert(shape)).toEqual({ type: 'number', exclusiveMinimum: 5 });
    expect(convertOutput(shape)).toEqual({ type: 'number', exclusiveMaximum: 9 });
  });

  test('converts a readonly shape', () => {
    expect(convert(d.object({ key1: d.string() }).readonly())).toEqual(convert(d.object({ key1: d.string() })));
  });
});

describe('annotations', () => {
  test('adds known annotations', () => {
    const shape = d.string().annotate({ title: 'aaa', description: 'bbb', examples: ['ccc'], xxx: 111 });

    expect(convert(shape)).toEqual({ type: 'string', title: 'aaa', description: 'bbb', examples: ['ccc'] });
  });

  test('ignores annotations that are not defined', () => {
    expect(Object.keys(convert(d.string().annotate({ title: undefined })))).toEqual(['type']);
  });

  test('preserves annotations of an optional shape', () => {
    expect(convert(d.object({ key1: d.string().annotate({ description: 'aaa' }).optional() })).properties).toEqual({
      key1: { type: 'string', description: 'aaa' },
    });
  });
});

describe('references', () => {
  test('converts a recursive shape', () => {
    const shape: d.AnyShape = d.object({ key1: d.array(d.lazy(() => shape)) });

    expect(convert(shape)).toEqual({
      type: 'object',
      properties: { key1: { type: 'array', items: { $ref: '#' } } },
      required: ['key1'],
    });
  });

  test('creates a definition for a nested recursive shape', () => {
    const shape: d.AnyShape = d.object({ key1: d.lazy(() => shape).optional() });

    expect(convert(d.object({ key2: shape, key3: shape }))).toEqual({
      type: 'object',
      properties: { key2: { $ref: '#/$defs/Shape1' }, key3: { $ref: '#/$defs/Shape1' } },
      required: ['key2', 'key3'],
      $defs: { Shape1: { type: 'object', properties: { key1: { $ref: '#/$defs/Shape1' } } } },
    });
  });

  test('creates a separate definition for a recursive shape that is used in checks of the output', () => {
    const shape: d.AnyShape = d.object({ key1: d.lazy(() => shape).optional() });

    expect(convertOutput(d.object({ key2: shape, key3: d.any().not(shape), key4: d.any().not(shape) }))).toEqual({
      type: 'object',
      properties: {
        key2: { $ref: '#/$defs/Shape1' },
        key3: { not: { $ref: '#/$defs/Shape2' } },
        key4: { not: { $ref: '#/$defs/Shape2' } },
      },
      required: ['key2'],
      $defs: {
        Shape1: { type: 'object', properties: { key1: { $ref: '#/$defs/Shape1' } } },
        Shape2: { type: 'object', properties: { key1: { $ref: '#/$defs/Shape2' } } },
      },
    });
  });

  test('inlines shapes that are not recursive', () => {
    const shape = d.string().min(3);

    expect(convert(d.object({ key1: shape, key2: d.lazy(() => shape) })).properties).toEqual({
      key1: { type: 'string', minLength: 3 },
      key2: { type: 'string', minLength: 3 },
    });
  });

  test('uses names of definitions', () => {
    const shape: d.AnyShape = d.object({ key1: d.lazy(() => shape).nullable() });
    const definitions = { Aaa: shape, Bbb: d.string(), Ccc: shape };

    const schema = {
      Aaa: {
        type: 'object',
        properties: { key1: { anyOf: [{ $ref: '#/$defs/Aaa' }, { type: 'null' }] } },
        required: ['key1'],
      },
      Bbb: { type: 'string' },
      Ccc: { $ref: '#/$defs/Aaa' },
    };

    expect(convert(d.array(shape), { definitions })).toEqual({
      type: 'array',
      items: { $ref: '#/$defs/Aaa' },
      $defs: schema,
    });
    expect(convert(shape, { definitions })).toEqual({ $ref: '#/$defs/Aaa', $defs: schema });
  });

  test('escapes names of definitions', () => {
    const shape = d.string();

    expect(convert(d.array(shape), { definitions: { 'a/b~c d': shape } })).toEqual({
      type: 'array',
      items: { $ref: '#/$defs/a~1b~0c%20d' },
      $defs: { 'a/b~c d': { type: 'string' } },
    });
  });

  test('does not generate a name that is already used', () => {
    const shape: d.AnyShape = d.array(d.lazy(() => shape));

    expect(convert(d.object({ key1: shape }), { definitions: { Shape1: d.string() } }).$defs).toEqual({
      Shape1: { type: 'string' },
      Shape2: { type: 'array', items: { $ref: '#/$defs/Shape2' } },
    });
  });

  test('preserves the default value of a definition', () => {
    const shape = d.string().optional('aaa');

    expect(convert(d.object({ key1: shape }), { definitions: { Aaa: shape } })).toEqual({
      type: 'object',
      properties: { key1: { $ref: '#/$defs/Aaa' } },
      $defs: { Aaa: { type: 'string', default: 'aaa' } },
    });
  });
});

describe('replacer', () => {
  test('replaces the generated schema', () => {
    const shape = d.object({ key1: d.string().optional(), key2: d.number() });

    expect(
      convert(shape, { replacer: shape => (shape instanceof d.StringShape ? { type: 'string', format: 'aaa' } : null) })
    ).toEqual({
      type: 'object',
      properties: { key1: { type: 'string', format: 'aaa' }, key2: { type: 'number' } },
      required: ['key2'],
    });
  });

  test('receives the generated schema that can be updated', () => {
    const replacer = vi.fn((_shape, schema) => {
      schema['x-aaa'] = 111;
    });

    expect(convert(d.string().annotate({ title: 'aaa' }), { replacer })).toEqual({
      type: 'string',
      title: 'aaa',
      'x-aaa': 111,
    });
    expect(replacer).toHaveBeenCalledTimes(1);
  });

  test('is called once for a shape that has a definition', () => {
    const replacer = vi.fn();
    const shape = d.string();

    convert(d.object({ key1: shape, key2: shape }), { definitions: { Aaa: shape }, replacer });

    expect(replacer.mock.calls.filter(args => args[0] === shape).length).toBe(1);
  });

  test('receives null if the shape cannot be represented', () => {
    const dateShape = d.date().annotate({ title: 'aaa' });
    const shape = d.object({ key1: dateShape });
    const replacer = vi.fn();

    expect(() => toJSONSchema(shape, { replacer })).toThrow('DateShape ' + ERROR);
    expect(replacer.mock.calls).toEqual([
      [dateShape, null],
      [shape, null],
    ]);

    expect(convert(shape, { replacer: (_shape, schema) => schema || {} })).toEqual({
      type: 'object',
      properties: { key1: { title: 'aaa' } },
      required: ['key1'],
    });
  });

  test('describes a shape that is used again after it could not be represented', () => {
    const dateShape = d.date();
    const shape = d.object({ key1: d.array(dateShape), key2: d.array(dateShape) });

    expect(
      convert(shape, {
        replacer: (shape, schema) => schema || (shape instanceof d.ArrayShape ? { type: 'array' } : null),
      })
    ).toEqual({
      type: 'object',
      properties: { key1: { type: 'array' }, key2: { type: 'array' } },
      required: ['key1', 'key2'],
    });
  });

  test('describes the default value of a shape that has a schema', () => {
    const replacer = (shape: d.AnyShape) => (shape instanceof d.DateShape ? { type: 'string' } : null);

    expect(convert(d.date().optional(new Date(0)), { side: 'output', replacer })).toEqual({ type: 'string' });
    expect(convert(d.date().optional(new Date(0)), { replacer })).toEqual({ type: 'string' });
  });

  test('rethrows errors', () => {
    const replacer = () => {
      throw new Error('aaa');
    };

    expect(() => toJSONSchema(d.string(), { replacer })).toThrow('aaa');
  });
});

describe('dialects', () => {
  const recursiveShape: d.AnyShape = d.object({
    key1: d
      .lazy(() => recursiveShape)
      .optional()
      .annotate({ title: 'aaa' }),
  });

  const shape = d.object({
    key1: d.tuple([d.string()], d.number()),
    key2: d.tuple([d.string(), d.number()]),
    key3: d.const('aaa'),
    key4: d.number().gt(3).lte(9),
    key5: d.array(d.number()).includes(111).nullable(),
    key6: d.or([d.string(), d.array(), d.null()]),
    key7: d.null(),
    key8: d.record(d.enum(['aaa', 'bbb']), d.string().annotate({ examples: ['ccc'] })),
    key9: recursiveShape,
  });

  test('converts to draft 07', () => {
    const schema = convert(shape, { dialect: 'draft-07' });

    expect(schema.properties).toEqual({
      key1: { type: 'array', items: [{ type: 'string' }], additionalItems: { type: 'number' }, minItems: 1 },
      key2: { type: 'array', items: [{ type: 'string' }, { type: 'number' }], additionalItems: false, minItems: 2 },
      key3: { type: 'string', const: 'aaa' },
      key4: { type: 'number', exclusiveMinimum: 3, maximum: 9 },
      key5: { type: ['array', 'null'], items: { type: 'number' }, contains: { type: 'number', const: 111 } },
      key6: { type: ['string', 'array', 'null'] },
      key7: { type: 'null' },
      key8: {
        type: 'object',
        propertyNames: { type: 'string', enum: ['aaa', 'bbb'] },
        additionalProperties: { type: 'string', examples: ['ccc'] },
      },
      key9: { $ref: '#/definitions/Shape1' },
    });
    expect(schema.definitions).toEqual({
      Shape1: { type: 'object', properties: { key1: { title: 'aaa', allOf: [{ $ref: '#/definitions/Shape1' }] } } },
    });
  });

  test('converts to draft 04', () => {
    const schema = convert(shape, { dialect: 'draft-04' });

    expect(schema.properties).toEqual({
      key1: { type: 'array', items: [{ type: 'string' }], additionalItems: { type: 'number' }, minItems: 1 },
      key2: { type: 'array', items: [{ type: 'string' }, { type: 'number' }], additionalItems: false, minItems: 2 },
      key3: { type: 'string', enum: ['aaa'] },
      key4: { type: 'number', minimum: 3, exclusiveMinimum: true, maximum: 9 },
      key5: {
        type: ['array', 'null'],
        items: { type: 'number' },
        not: { type: 'array', items: { not: { type: 'number', enum: [111] } } },
      },
      key6: { type: ['string', 'array', 'null'] },
      key7: { type: 'null' },
      key8: { type: 'object', additionalProperties: { type: 'string', examples: ['ccc'] } },
      key9: { $ref: '#/definitions/Shape1' },
    });
  });

  test('converts to OpenAPI', () => {
    const schema = convert(shape, { dialect: 'openapi-3.0' });

    expect(schema.properties).toEqual({
      key1: { type: 'array', items: { anyOf: [{ type: 'string' }, { type: 'number' }] }, minItems: 1 },
      key2: { type: 'array', items: { anyOf: [{ type: 'string' }, { type: 'number' }] }, minItems: 2, maxItems: 2 },
      key3: { type: 'string', enum: ['aaa'] },
      key4: { type: 'number', minimum: 3, exclusiveMinimum: true, maximum: 9 },
      key5: {
        type: 'array',
        nullable: true,
        items: { type: 'number' },
        not: { type: 'array', items: { not: { type: 'number', enum: [111] } } },
      },
      key6: {
        anyOf: [
          { type: 'string', nullable: true },
          { type: 'array', items: {} },
        ],
      },
      key7: { type: 'string', nullable: true, enum: [null] },
      key8: { type: 'object', additionalProperties: { type: 'string', example: 'ccc' } },
      key9: { $ref: '#/components/schemas/Shape1' },
    });
    expect(schema.components.schemas).toEqual({
      Shape1: {
        type: 'object',
        properties: { key1: { title: 'aaa', allOf: [{ $ref: '#/components/schemas/Shape1' }] } },
      },
    });
  });

  test('does not refer to the root of an OpenAPI schema', () => {
    const shape: d.AnyShape = d.array(d.lazy(() => shape));

    expect(toJSONSchema(shape, { dialect: 'openapi-3.0' })).toEqual({
      $ref: '#/components/schemas/Shape1',
      components: { schemas: { Shape1: { type: 'array', items: { $ref: '#/components/schemas/Shape1' } } } },
    });
  });

  test('chooses the strictest limit', () => {
    expect(convert(d.number().gt(3).gte(5).lt(9).lte(7), { dialect: 'draft-04' })).toEqual({
      type: 'number',
      minimum: 5,
      maximum: 7,
    });
    expect(convert(d.number().gt(5).gte(5).lt(7).lte(7), { dialect: 'draft-04' })).toEqual({
      type: 'number',
      minimum: 5,
      exclusiveMinimum: true,
      maximum: 7,
      exclusiveMaximum: true,
    });
  });

  test('does not change schemas returned by replacer', () => {
    const schema = { type: 'array', prefixItems: [{ const: 111 }] };

    toJSONSchema(d.date(), { dialect: 'draft-04', replacer: () => schema });

    expect(schema).toEqual({ type: 'array', prefixItems: [{ const: 111 }] });
  });
});

test('the schema and the shape accept the same values', () => {
  const treeShape: d.AnyShape = d.object({ key1: d.number(), key2: d.array(d.lazy(() => treeShape)).optional() });

  const shapes = [
    d.string().min(2).max(3).nullable(),
    d.or([d.int().gt(1), d.enum(['aaa', null]), d.boolean()]),
    d.tuple([d.string(), d.number().optional()], d.boolean()),
    d.array(d.or([d.string(), d.number()])).includes(1),
    d.object({ key1: d.number(), key2: d.any().nonOptional() }).exact(),
    d.object({ key1: d.string().optional(), key2: d.number().optional() }).rest(d.number()).xorKeys(['key1', 'key2']),
    d.record(d.string().max(4), d.number().multipleOf(2)),
    d.not(d.object({ key1: d.number() })),
    d.and([d.object({ key1: d.number() }), d.object({ key2: d.array() })]),
    treeShape,
  ];

  const values = [
    null,
    true,
    0,
    1,
    2.5,
    4,
    '',
    'aa',
    'aaa',
    'aaaa',
    [],
    ['aaa'],
    ['aaa', 1],
    ['aaa', 1, true],
    [1, 1],
    {},
    { key1: 1 },
    { key1: 2 },
    { key1: 'aaa' },
    { key2: 4 },
    { key1: 'aaa', key2: 4 },
    { key1: 1, key2: [] },
    { key1: 1, key2: [{ key1: 1 }] },
    { key1: 1, key2: [{ key1: 'aaa' }] },
    { key1: 1, key2: [], key3: 3 },
  ];

  const ajvOptions = { strictTypes: false, strictTuples: false };

  for (let i = 0; i < shapes.length; ++i) {
    const expected = values.map(value => shapes[i].try(value).ok);

    // Both outcomes must be covered
    expect(new Set(expected).size).toBe(2);

    const validate2020 = new Ajv2020(ajvOptions).compile(toJSONSchema(shapes[i]));
    const validate07 = new Ajv(ajvOptions).compile(toJSONSchema(shapes[i], { dialect: 'draft-07' }));

    expect(values.map(value => validate2020(value))).toEqual(expected);
    expect(values.map(value => validate07(value))).toEqual(expected);
  }
});
