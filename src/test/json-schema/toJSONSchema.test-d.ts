import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.ts';
import type { JSONSchema } from '../../main/json-schema.ts';
import { fromJSONSchema, toJSONSchema } from '../../main/json-schema.ts';

test('toJSONSchema', () => {
  expectTypeOf(toJSONSchema(d.string())).toEqualTypeOf<JSONSchema>();

  expectTypeOf(fromJSONSchema(toJSONSchema(d.string()))).toEqualTypeOf<d.Shape<any, any>>();
});

test('accepts any shape', () => {
  toJSONSchema(d.never());

  toJSONSchema(d.string().convert(parseFloat));

  toJSONSchema(d.object({ key1: d.string() }), { definitions: { Aaa: d.string(), Bbb: d.never() } });
});

test('options', () => {
  toJSONSchema(d.string(), {
    dialect: 'openapi-3.0',
    side: 'output',
    replacer: (shape, schema) => {
      expectTypeOf(shape).toEqualTypeOf<d.AnyShape>();

      expectTypeOf(schema).toEqualTypeOf<JSONSchema | null>();

      return shape.annotations.jsonSchema;
    },
  });

  toJSONSchema(d.string(), { replacer: (_shape, schema) => schema || {} });

  toJSONSchema(d.string(), { replacer: () => {} });

  // @ts-expect-error
  toJSONSchema(d.string(), { dialect: 'aaa' });

  // @ts-expect-error
  toJSONSchema(d.string(), { replacer: () => 111 });
});
