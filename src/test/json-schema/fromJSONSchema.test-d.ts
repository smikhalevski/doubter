import { expectTypeOf, test } from 'vitest';
import type { Shape } from '../../main/index.ts';
import { fromJSONSchema } from '../../main/json-schema.ts';

test('fromJSONSchema', () => {
  expectTypeOf(fromJSONSchema({ type: 'string' })).toEqualTypeOf<Shape<any, any>>();

  expectTypeOf(fromJSONSchema(true)).toEqualTypeOf<Shape<any, any>>();

  expectTypeOf(fromJSONSchema<string>({ type: 'string' })).toEqualTypeOf<Shape<string, string>>();

  expectTypeOf(fromJSONSchema<string | undefined, string>({ type: 'string', default: 'aaa' })).toEqualTypeOf<
    Shape<string | undefined, string>
  >();
});

test('accepts schemas with widened types', () => {
  // The type of a schema that is imported from a JSON file
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'object',
    properties: { key1: { type: 'string', 'x-aaa': 111 }, key2: { type: ['string', 'null'] } },
    required: ['key1'],
  };

  fromJSONSchema(schema);
});

test('accepts readonly schemas', () => {
  fromJSONSchema({
    type: ['object', 'null'],
    properties: { key1: { enum: ['aaa', 111] }, key2: { type: 'array', items: [{ type: 'string' }] } },
    required: ['key1'],
    allOf: [true, { minProperties: 1 }],
  } as const);
});

test('accepts schemas described by an interface', () => {
  interface MySchema {
    type?: 'object' | 'string';
    properties?: { [key: string]: MySchema | boolean };
    required?: string[];
  }

  const schema: MySchema = { type: 'object', properties: { key1: { type: 'string' }, key2: true } };

  fromJSONSchema(schema);
});

test('rejects invalid schemas', () => {
  // @ts-expect-error
  fromJSONSchema('aaa');

  // @ts-expect-error
  fromJSONSchema({ type: 111 });

  // @ts-expect-error
  fromJSONSchema({ required: 'aaa' });

  // @ts-expect-error
  fromJSONSchema({ properties: { key1: { minLength: '111' } } });
});
