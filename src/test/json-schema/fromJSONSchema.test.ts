import { Ajv } from 'ajv';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, test } from 'vitest';
import {
  CODE_ANY_DENY,
  CODE_ANY_REFINE,
  CODE_ARRAY_INCLUDES,
  CODE_ARRAY_MIN,
  CODE_NUMBER_GTE,
  CODE_NUMBER_INT,
  CODE_OBJECT_EXACT,
  CODE_STRING_MAX,
  CODE_STRING_MIN,
  CODE_STRING_REGEX,
  CODE_STRING_URL,
  CODE_TYPE_CONST,
  CODE_TYPE_ENUM,
  CODE_TYPE_NEVER,
  CODE_TYPE_NUMBER,
  CODE_TYPE_OBJECT,
  CODE_TYPE_STRING,
  CODE_TYPE_TUPLE,
  CODE_TYPE_UNION,
} from '../../main/constants.ts';
import * as d from '../../main/index.ts';
import type { JSONSchema } from '../../main/json-schema.ts';
import { fromJSONSchema, toJSONSchema } from '../../main/json-schema.ts';

/**
 * Returns codes and paths of issues, or `null` if the value conforms the schema.
 */
function getIssues(schema: JSONSchema | boolean, value: unknown, options?: d.ParseOptions) {
  const result = fromJSONSchema(schema).try(value, options);

  if (result.ok) {
    return null;
  }

  return result.issues.map(issue => (issue.path === undefined ? [issue.code] : [issue.code, ...issue.path]));
}

function isValid(schema: JSONSchema | boolean, value: unknown): boolean {
  return getIssues(schema, value) === null;
}

test('converts boolean and empty schemas', () => {
  expect(getIssues(true, 'aaa')).toBeNull();
  expect(getIssues({}, 'aaa')).toBeNull();
  expect(getIssues(false, 'aaa')).toEqual([[CODE_TYPE_NEVER]]);
});

describe('types', () => {
  test('converts a type to a shape', () => {
    expect(fromJSONSchema({ type: 'string' })).toBeInstanceOf(d.StringShape);
    expect(fromJSONSchema({ type: 'number' })).toBeInstanceOf(d.NumberShape);
    expect(fromJSONSchema({ type: 'boolean' })).toBeInstanceOf(d.BooleanShape);
    expect(fromJSONSchema({ type: 'object' })).toBeInstanceOf(d.ObjectShape);
    expect(fromJSONSchema({ type: 'array' })).toBeInstanceOf(d.ArrayShape);
    expect(fromJSONSchema({ type: 'null' })).toBeInstanceOf(d.ConstShape);
  });

  test('converts integers', () => {
    expect(getIssues({ type: 'integer' }, 1)).toBeNull();
    expect(getIssues({ type: 'integer' }, 1.5)).toEqual([[CODE_NUMBER_INT]]);
  });

  test('converts several types', () => {
    const schema = { type: ['string', 'null'], minLength: 3 };

    expect(getIssues(schema, 'aaa')).toBeNull();
    expect(getIssues(schema, null)).toBeNull();
    expect(getIssues(schema, 'aa')).toEqual([['string.min']]);
    expect(getIssues(schema, 111)).toEqual([[CODE_TYPE_UNION]]);
  });

  test('converts nullable schemas', () => {
    expect(isValid({ type: 'string', nullable: true }, null)).toBe(true);
    expect(isValid({ type: 'string', nullable: false }, null)).toBe(false);
    expect(isValid({ allOf: [{ type: 'string' }], nullable: true }, null)).toBe(true);
    expect(isValid({ type: 'string', nullable: true, enum: ['aaa'] }, null)).toBe(false);
    expect(isValid({ type: 'string', nullable: true, enum: [null] }, null)).toBe(true);
  });

  test('applies keywords only to values of the corresponding type', () => {
    const schema = { minLength: 3, minimum: 3, minItems: 3, required: ['key1'] };

    expect(getIssues(schema, 'aa')).toEqual([['string.min']]);
    expect(getIssues(schema, 2)).toEqual([[CODE_NUMBER_GTE]]);
    expect(getIssues(schema, [])).toEqual([[CODE_ARRAY_MIN]]);
    expect(getIssues(schema, {})).toEqual([[CODE_ANY_DENY, 'key1']]);
    expect(getIssues(schema, null)).toBeNull();
    expect(getIssues(schema, true)).toBeNull();
  });

  test('throws if the type is unknown', () => {
    expect(() => fromJSONSchema({ type: 'aaa' })).toThrow('Unknown JSON Schema type: aaa');
  });
});

describe('strings', () => {
  test('counts characters', () => {
    // A single character that consists of two code units
    expect(isValid({ type: 'string', maxLength: 1 }, '\ud83d\ude00')).toBe(true);
    expect(isValid({ type: 'string', minLength: 2 }, '\ud83d\ude00')).toBe(false);
    expect(isValid({ type: 'string', minLength: 2 }, '\ude00\ud83d')).toBe(true);
    expect(getIssues({ type: 'string', maxLength: 1 }, 'aa')).toEqual([[CODE_STRING_MAX]]);
  });

  test('counts characters of strings that are close to the limit', () => {
    const minSchema = { type: 'string', minLength: 3 };
    const maxSchema = { type: 'string', maxLength: 3 };
    const values = [
      '',
      'aa',
      'aaa',
      'aaaa',
      'a\ud83d\ude00',
      'aa\ud83d\ude00',
      '\ud83d\ude00'.repeat(3),
      'a'.repeat(7),
    ];

    expect(values.map(value => isValid(minSchema, value))).toEqual([false, false, true, true, false, true, true, true]);
    expect(values.map(value => isValid(maxSchema, value))).toEqual([true, true, true, false, true, true, true, false]);
    expect(isValid({ type: 'string', minLength: 0, maxLength: 0 }, '')).toBe(true);
    expect(isValid({ type: 'string', maxLength: 0 }, 'a')).toBe(false);
  });

  test('converts patterns', () => {
    expect(getIssues({ type: 'string', pattern: '^\\p{Lu}' }, 'Aa')).toBeNull();
    expect(getIssues({ type: 'string', pattern: '^\\p{Lu}' }, 'aa')).toEqual([[CODE_STRING_REGEX]]);
  });

  test('converts patterns that are not allowed in the unicode mode', () => {
    expect(isValid({ type: 'string', pattern: '^a\\-b$' }, 'a-b')).toBe(true);
  });

  test('checks the uri format', () => {
    expect(getIssues({ type: 'string', format: 'uri' }, 'https://example.com')).toBeNull();
    expect(getIssues({ type: 'string', format: 'uri' }, 'aaa')).toEqual([[CODE_STRING_URL]]);
    expect(getIssues({ format: 'uri' }, 'aaa')).toEqual([[CODE_STRING_URL]]);
    expect(getIssues({ format: 'uri' }, 111)).toBeNull();
  });

  test('preserves other formats as annotations', () => {
    const shape = fromJSONSchema({ type: 'string', format: 'email' });

    expect(shape.annotations).toEqual({ format: 'email' });
    expect(shape.parse('aaa')).toBe('aaa');
  });
});

describe('numbers', () => {
  test('converts limits', () => {
    const schema = { type: 'number', minimum: 1, maximum: 5, exclusiveMinimum: 2, exclusiveMaximum: 4 };

    expect([1, 2, 3, 4, 5].map(value => isValid(schema, value))).toEqual([false, false, true, false, false]);
  });

  test('converts exclusive limits of draft 04', () => {
    const schema = { type: 'number', minimum: 1, maximum: 3, exclusiveMinimum: true, exclusiveMaximum: true };

    expect([1, 2, 3].map(value => isValid(schema, value))).toEqual([false, true, false]);

    const inclusiveSchema = { ...schema, exclusiveMinimum: false, exclusiveMaximum: false };

    expect([1, 2, 3].map(value => isValid(inclusiveSchema, value))).toEqual([true, true, true]);
  });

  test('converts multiples', () => {
    expect(isValid({ type: 'number', multipleOf: 3 }, 9)).toBe(true);
    expect(isValid({ type: 'number', multipleOf: 3 }, 10)).toBe(false);
    expect(isValid({ type: 'number', multipleOf: 3 }, 1e21)).toBe(false);
    expect(isValid({ type: 'number', multipleOf: 0.01 }, 4.35)).toBe(true);
    expect(isValid({ type: 'number', multipleOf: 0.01 }, 1234567890.12)).toBe(true);
    expect(isValid({ type: 'number', multipleOf: 0.01 }, 4.355)).toBe(false);
  });
});

describe('arrays', () => {
  test('converts items', () => {
    expect(getIssues({ type: 'array', items: { type: 'string' } }, ['aaa', 111])).toEqual([[CODE_TYPE_STRING, 1]]);
    expect(getIssues({ type: 'array', items: false }, [])).toBeNull();
    expect(getIssues({ type: 'array', items: false }, [111])).toEqual([[CODE_TYPE_TUPLE]]);
  });

  test('converts a tuple that requires all its items', () => {
    const shape = fromJSONSchema({
      type: 'array',
      prefixItems: [{ type: 'string' }, { type: 'number' }],
      items: false,
      minItems: 2,
    });

    expect(shape).toBeInstanceOf(d.ArrayShape);
    expect((shape as d.ArrayShape<any, any>).headShapes.length).toBe(2);
    expect((shape as d.ArrayShape<any, any>).restShape).toBeNull();
    expect(shape.operations.length).toBe(0);
  });

  test('converts a tuple with items that can be absent', () => {
    const schema = { type: 'array', prefixItems: [{ type: 'string' }, { type: 'number' }], items: { type: 'boolean' } };

    expect(getIssues(schema, [])).toBeNull();
    expect(getIssues(schema, ['aaa'])).toBeNull();
    expect(getIssues(schema, ['aaa', 111, true])).toBeNull();
    expect(getIssues(schema, [111])).toEqual([[CODE_TYPE_STRING, 0]]);
    expect(getIssues(schema, ['aaa', 'bbb', 'ccc'])).toEqual([
      [CODE_TYPE_NUMBER, 1],
      ['type.boolean', 2],
    ]);
    expect(getIssues({ ...schema, items: false }, ['aaa', 111, true])).toEqual([[CODE_TYPE_TUPLE]]);
    expect(getIssues({ ...schema, minItems: 1 }, [])).toEqual([[CODE_ARRAY_MIN]]);
    expect(getIssues({ ...schema, minItems: 1 }, ['aaa'])).toBeNull();
  });

  test('converts a tuple of older drafts', () => {
    const schema = { type: 'array', items: [{ type: 'string' }], additionalItems: { type: 'number' } };

    expect(getIssues(schema, ['aaa', 111])).toBeNull();
    expect(getIssues(schema, ['aaa', 'bbb'])).toEqual([[CODE_TYPE_NUMBER, 1]]);
    // Additional items are ignored if there's no tuple
    expect(getIssues({ type: 'array', additionalItems: false }, ['aaa'])).toBeNull();
  });

  test('converts length limits', () => {
    const schema = { type: 'array', minItems: 1, maxItems: 2 };

    expect([[], [1], [1, 2], [1, 2, 3]].map(value => isValid(schema, value))).toEqual([false, true, true, false]);
  });

  test('checks that items are unique', () => {
    const schema = { type: 'array', uniqueItems: true };

    expect(getIssues(schema, [111, 111])).toEqual([[CODE_ANY_REFINE]]);
    expect(isValid(schema, [1, '1', true, null, [], {}])).toBe(true);
    expect(isValid(schema, [{ key1: 1, key2: [2] }, 1, { key2: [2], key1: 1 }])).toBe(false);
    expect(isValid(schema, [{ key1: 1 }, { key1: 2 }, { key2: 1 }, { key1: 1, key2: 1 }])).toBe(true);
    expect(isValid(schema, [[], {}])).toBe(true);
    expect(isValid({ type: 'array', uniqueItems: false }, [111, 111])).toBe(true);
  });

  test('checks that items of a large array are unique', () => {
    const schema = { type: 'array', uniqueItems: true };
    const values = [];

    for (let i = 0; i < 100; ++i) {
      values.push({ key1: i, key2: ['aaa', { key3: null }] });
    }

    expect(isValid(schema, values)).toBe(true);
    expect(isValid(schema, [...values, { key2: ['aaa', { key3: null }], key1: 50 }])).toBe(false);
    expect(isValid(schema, [...values, { key1: '50', key2: ['aaa', { key3: null }] }])).toBe(true);
    // Values that look the same if they aren't escaped
    expect(isValid(schema, [...values, ['a', 'b'], ['a,b'], ['a","b'], { a: 'b,c:d' }, { a: 'b', c: 'd' }])).toBe(true);
    expect(isValid(schema, [...values, [], {}, [[]], [{}], '[]', '{}', [null], ['null']])).toBe(true);
    expect(isValid(schema, [...values, { a: 1, b: 2 }, { 'a:1,b': 2 }])).toBe(true);
  });

  test('checks that there are matching items', () => {
    const schema = { type: 'array', contains: { type: 'string' } };

    expect(getIssues(schema, [111, 'aaa'])).toBeNull();
    expect(getIssues(schema, [])).toEqual([[CODE_ARRAY_INCLUDES]]);

    const rangeSchema = { ...schema, minContains: 2, maxContains: 3 };

    expect(getIssues(rangeSchema, ['aaa', 111])).toEqual([[CODE_ARRAY_INCLUDES]]);
    expect(getIssues(rangeSchema, ['aaa', 111, 'aaa', 'aaa'])).toBeNull();
    expect(getIssues(rangeSchema, ['aaa', 'aaa', 'aaa', 'aaa'])).toEqual([[CODE_ANY_REFINE]]);
    expect(getIssues({ ...schema, minContains: 0 }, [])).toBeNull();
  });
});

describe('objects', () => {
  test('converts properties', () => {
    const schema = {
      type: 'object',
      properties: { key1: { type: 'string' }, key2: { type: 'number' }, key3: {} },
      required: ['key1'],
    };

    const shape = fromJSONSchema(schema) as d.ObjectShape<any, any>;

    expect(shape.propShapes.key1).toBeInstanceOf(d.StringShape);
    expect(shape.propShapes.key2).toBeInstanceOf(d.ReplaceShape);
    expect(shape.propShapes.key3.constructor).toBe(d.Shape);

    expect(getIssues(schema, { key1: 'aaa', key4: 111 })).toBeNull();
    expect(getIssues(schema, {})).toEqual([[CODE_TYPE_STRING, 'key1']]);
    expect(getIssues(schema, { key1: 'aaa', key2: 'bbb' })).toEqual([[CODE_TYPE_NUMBER, 'key2']]);
    expect(getIssues(schema, [])).toEqual([[CODE_TYPE_OBJECT]]);
  });

  test('converts required properties that can have any value', () => {
    expect(getIssues({ type: 'object', required: ['key1'] }, { key1: null })).toBeNull();
    expect(getIssues({ type: 'object', required: ['key1'] }, {})).toEqual([[CODE_ANY_DENY, 'key1']]);
    expect(getIssues({ type: 'object', properties: { key1: { not: {} } } }, {})).toBeNull();
    expect(
      getIssues({ type: 'object', properties: { key1: { not: { type: 'string' } } }, required: ['key1'] }, {})
    ).toEqual([[CODE_ANY_DENY, 'key1']]);
  });

  test('converts additional properties', () => {
    const schema = { type: 'object', properties: { key1: { type: 'string' } } };

    expect(getIssues({ ...schema, additionalProperties: false }, { key1: 'aaa', key2: 111 })).toEqual([
      [CODE_OBJECT_EXACT],
    ]);
    expect(getIssues({ ...schema, additionalProperties: { type: 'number' } }, { key1: 'aaa', key2: 'bbb' })).toEqual([
      [CODE_TYPE_NUMBER, 'key2'],
    ]);
    expect(
      getIssues({ ...schema, additionalProperties: { type: 'number' }, required: ['key2'] }, { key2: 'bbb' })
    ).toEqual([[CODE_TYPE_NUMBER, 'key2']]);
  });

  test('converts properties that match a pattern', () => {
    const schema = {
      type: 'object',
      properties: { aaa: { type: 'string' } },
      patternProperties: { '^a': { minLength: 3 }, b$: { type: 'number' } },
      additionalProperties: false,
    };

    expect(getIssues(schema, { aaa: 'aaa', bbb: 111, ccb: 222 })).toBeNull();
    expect(getIssues(schema, { aaa: 'a', bbb: 'bbb', ccc: 111 })).toEqual([
      ['string.min', 'aaa'],
      [CODE_TYPE_NUMBER, 'bbb'],
      [CODE_TYPE_NEVER, 'ccc'],
    ]);
    expect(getIssues(schema, { aaa: 'a', bbb: 'bbb', ccc: 111 }, { maxIssues: 2 })).toEqual([
      ['string.min', 'aaa'],
      [CODE_TYPE_NUMBER, 'bbb'],
    ]);
    // The key that is described by properties isn't additional
    expect(getIssues({ ...schema, properties: { key1: { type: 'string' } } }, { key1: 'aaa' })).toBeNull();
    // Patterns that match the same key are combined
    expect(getIssues(schema, { ab: 'ab' })).toEqual([
      ['string.min', 'ab'],
      [CODE_TYPE_NUMBER, 'ab'],
    ]);
  });

  test('limits the number of issues of properties that match a pattern', () => {
    const schema = {
      type: 'object',
      patternProperties: { '^key': { type: 'array', items: { type: 'number' } } },
    };
    const value = { key1: ['aaa'], key2: ['bbb', 'ccc', 'ddd'] };

    expect(getIssues(schema, value, { maxIssues: 3 })).toEqual([
      [CODE_TYPE_NUMBER, 'key1', 0],
      [CODE_TYPE_NUMBER, 'key2', 0],
      [CODE_TYPE_NUMBER, 'key2', 1],
    ]);
  });

  test('converts property names', () => {
    const schema = { type: 'object', propertyNames: { maxLength: 4 } };

    expect(getIssues(schema, { key1: 111 })).toBeNull();
    expect(getIssues(schema, { key11: 111 })).toEqual([[CODE_STRING_MAX, 'key11']]);
  });

  test('converts limits of the number of properties', () => {
    const schema = { type: 'object', minProperties: 1, maxProperties: 2 };

    expect([{}, { a: 1 }, { a: 1, b: 1 }, { a: 1, b: 1, c: 1 }].map(value => isValid(schema, value))).toEqual([
      false,
      true,
      true,
      false,
    ]);
  });

  test('converts the __proto__ property', () => {
    const schema = JSON.parse('{ "type": "object", "properties": { "__proto__": { "type": "number" } } }');

    expect(Object.keys((fromJSONSchema(schema) as d.ObjectShape<any, any>).propShapes)).toEqual(['__proto__']);
    expect(getIssues(schema, JSON.parse('{ "__proto__": "aaa" }'))).toEqual([[CODE_TYPE_NUMBER, '__proto__']]);
  });
});

describe('values', () => {
  test('converts primitive values', () => {
    expect(fromJSONSchema({ const: 'aaa' })).toBeInstanceOf(d.ConstShape);
    expect(fromJSONSchema({ enum: ['aaa', 111] })).toBeInstanceOf(d.EnumShape);
    expect(getIssues({ const: 'aaa' }, 'bbb')).toEqual([[CODE_TYPE_CONST]]);
    expect(getIssues({ enum: ['aaa', 111] }, 'bbb')).toEqual([[CODE_TYPE_ENUM]]);
  });

  test('ignores values that do not conform the type', () => {
    expect((fromJSONSchema({ type: 'string', enum: ['aaa', 111, null] }) as d.ConstShape<any>).value).toBe('aaa');
    expect((fromJSONSchema({ type: 'integer', enum: [111, 1.5, 'aaa'] }) as d.ConstShape<any>).value).toBe(111);
    expect((fromJSONSchema({ type: ['number', 'null'], enum: [1.5, 'aaa', null] }) as any).values).toEqual([1.5, null]);
    expect(fromJSONSchema({ type: 'string', enum: [111] })).toBeInstanceOf(d.NeverShape);
    expect(fromJSONSchema({ enum: ['aaa'], const: 'bbb' })).toBeInstanceOf(d.NeverShape);
    expect(fromJSONSchema({ enum: ['aaa', 'bbb'], const: 'bbb' })).toBeInstanceOf(d.ConstShape);
  });

  test('applies keywords of a type to values', () => {
    const schema = { type: 'string', enum: ['aaa', 'bbbb'], maxLength: 3 };

    expect(['aaa', 'bbbb', 'ccc'].map(value => isValid(schema, value))).toEqual([true, false, false]);
    expect([1, 5, 'aaa'].map(value => isValid({ enum: [1, 5, 'aaa'], minimum: 3 }, value))).toEqual([
      false,
      true,
      true,
    ]);
    expect(isValid({ type: 'string', enum: ['aaa'], format: 'uri' }, 'aaa')).toBe(false);
  });

  test('throws if the type of values is unknown', () => {
    expect(() => fromJSONSchema({ type: 'aaa', enum: ['bbb'] })).toThrow('Unknown JSON Schema type: aaa');
  });

  test('compares objects and arrays by their contents', () => {
    expect(getIssues({ const: { key1: [1], key2: 2 } }, { key2: 2, key1: [1] })).toBeNull();
    expect(getIssues({ const: { key1: [1] } }, { key1: [2] })).toEqual([[CODE_TYPE_CONST]]);
    expect(getIssues({ const: { key1: [1] } }, { key1: [1], key2: 2 })).toEqual([[CODE_TYPE_CONST]]);
    expect(getIssues({ enum: ['aaa', []] }, [])).toBeNull();
    expect(getIssues({ enum: ['aaa', []] }, {})).toEqual([[CODE_TYPE_ENUM]]);
    expect(getIssues({ type: 'string', enum: ['aaa', []] }, [])).toEqual([[CODE_TYPE_CONST]]);
    expect(getIssues({ type: 'array', enum: ['aaa', [1]], maxItems: 3 }, [1])).toBeNull();
  });
});

describe('combinations', () => {
  test('converts allOf', () => {
    const schema = { type: 'string', allOf: [{ minLength: 2 }, { maxLength: 3 }] };

    expect(['a', 'aa', 'aaa', 'aaaa'].map(value => isValid(schema, value))).toEqual([false, true, true, false]);
  });

  test('converts anyOf', () => {
    const schema = { anyOf: [{ type: 'string' }, { type: 'number', minimum: 3 }] };

    expect(['aaa', 3, 2, null].map(value => isValid(schema, value))).toEqual([true, true, false, false]);
    expect(fromJSONSchema({ anyOf: [{ type: 'string' }] })).toBeInstanceOf(d.StringShape);
  });

  test('converts oneOf', () => {
    const schema = { oneOf: [{ type: 'string' }, { type: ['string', 'number'], minLength: 3 }] };

    expect(getIssues(schema, 'aa')).toBeNull();
    expect(getIssues(schema, 111)).toBeNull();
    expect(getIssues(schema, 'aaa')).toEqual([[CODE_ANY_REFINE]]);
    expect(getIssues(schema, null)).toEqual([[CODE_TYPE_UNION]]);
    expect(fromJSONSchema({ oneOf: [{ type: 'string' }] })).toBeInstanceOf(d.StringShape);
  });

  test('converts oneOf that has the same schema several times', () => {
    const schema = { oneOf: [{ $ref: '#/$defs/Aaa' }, { $ref: '#/$defs/Aaa' }], $defs: { Aaa: { type: 'string' } } };

    expect(getIssues(schema, 'aaa')).toEqual([[CODE_ANY_REFINE]]);
  });

  test('applies oneOf to the value that does not have default values', () => {
    const schema = {
      oneOf: [
        { properties: { key1: { default: 111 } }, required: ['key2'] },
        { properties: { key1: { type: 'string' } }, required: ['key2'] },
        { required: ['key1'] },
      ],
    };

    expect(getIssues(schema, { key2: 222 })).toEqual([[CODE_ANY_REFINE]]);
    expect(fromJSONSchema(schema).parse({ key1: 333 })).toEqual({ key1: 333 });
  });

  test('converts not', () => {
    expect(isValid({ not: { type: 'string' } }, 111)).toBe(true);
    expect(isValid({ not: { type: 'string' } }, 'aaa')).toBe(false);
  });

  test('converts conditions', () => {
    const schema = { if: { type: 'string' }, then: { minLength: 3 }, else: { type: 'number' } };

    expect(getIssues(schema, 'aaa')).toBeNull();
    expect(getIssues(schema, 'aa')).toEqual([['string.min']]);
    expect(getIssues(schema, 111)).toBeNull();
    expect(getIssues(schema, null)).toEqual([[CODE_TYPE_NUMBER]]);
    expect(getIssues({ if: { type: 'string' }, else: { type: 'number' } }, 'aaa')).toBeNull();
    expect(getIssues({ then: false, else: false }, 'aaa')).toBeNull();
    // Conditions aren't applied to an absent property
    expect(getIssues({ properties: { key1: schema } }, {})).toBeNull();
  });

  test('converts dependencies between properties', () => {
    expect(getIssues({ dependentRequired: { key1: ['key2'] } }, { key1: 111 })).toEqual([[CODE_ANY_DENY, 'key2']]);
    expect(getIssues({ dependentRequired: { key1: ['key2'] } }, { key3: 111 })).toBeNull();
    expect(getIssues({ dependentRequired: { key1: ['key2'] } }, 'aaa')).toBeNull();
    expect(getIssues({ dependentSchemas: { key1: { maxProperties: 1 } } }, { key1: 111, key2: 222 })).toEqual([
      ['object.maxKeyCount'],
    ]);
    expect(getIssues({ dependencies: { key1: ['key2'], key3: { required: ['key4'] } } }, { key1: 1, key3: 1 })).toEqual(
      [
        [CODE_ANY_DENY, 'key2'],
        [CODE_ANY_DENY, 'key4'],
      ]
    );
  });

  test('converts different dependencies of the same property', () => {
    const schema = { dependentRequired: { key1: ['key2'] }, dependentSchemas: { key1: { required: ['key3'] } } };

    expect(getIssues(schema, { key1: 111 })).toEqual([
      [CODE_ANY_DENY, 'key2'],
      [CODE_ANY_DENY, 'key3'],
    ]);
  });
});

describe('references', () => {
  test('resolves references', () => {
    const schema = {
      type: 'object',
      properties: { key1: { $ref: '#/$defs/a~1b~0c%20d' }, key2: { $ref: '#/properties/key1' } },
      required: ['key1'],
      $defs: { 'a/b~c d': { type: 'string' } },
    };

    expect(getIssues(schema, { key1: 'aaa', key2: 'bbb' })).toBeNull();
    expect(getIssues(schema, { key1: 111, key2: 222 })).toEqual([
      [CODE_TYPE_STRING, 'key1'],
      [CODE_TYPE_STRING, 'key2'],
    ]);
  });

  test('converts recursive schemas', () => {
    const schema = {
      type: 'object',
      properties: { key1: { type: 'number' }, key2: { type: 'array', items: { $ref: '#' } } },
      required: ['key1'],
    };

    expect(getIssues(schema, { key1: 111, key2: [{ key1: 222, key2: [] }] })).toBeNull();
    expect(getIssues(schema, { key1: 111, key2: [{ key2: [{ key1: 'aaa' }] }] })).toEqual([
      [CODE_TYPE_NUMBER, 'key2', 0, 'key1'],
      [CODE_TYPE_NUMBER, 'key2', 0, 'key2', 0, 'key1'],
    ]);
  });

  test('converts keywords next to a recursive reference', () => {
    // A recursive shape must not be used until its schema is converted
    expect(isValid({ properties: { key1: { $ref: '#' } }, enum: ['aaa', 'bbb'] }, 'aaa')).toBe(true);
    expect(isValid({ contains: { properties: { key1: { $ref: '#' } } } }, [{ key1: [111] }])).toBe(true);
  });

  test('applies keywords next to a reference', () => {
    const schema = { $ref: '#/$defs/Aaa', minLength: 3, $defs: { Aaa: { type: 'string' } } };

    expect(getIssues(schema, 'aaa')).toBeNull();
    expect(getIssues(schema, 'aa')).toEqual([['string.min']]);
    expect(getIssues(schema, 111)).toEqual([[CODE_TYPE_STRING]]);
  });

  test('ignores keywords next to a reference in older drafts', () => {
    const schema = {
      $schema: 'http://json-schema.org/draft-07/schema#',
      properties: {
        key1: { $ref: '#/definitions/Aaa', minLength: 3, default: 'aaa' },
        key2: { $ref: '#/definitions/Aaa', default: 'aaa' },
      },
      required: ['key1'],
      definitions: { Aaa: { type: 'string' } },
    };

    expect(getIssues(schema, { key1: 'aa' })).toBeNull();
    expect(getIssues(schema, {})).toEqual([[CODE_TYPE_STRING, 'key1']]);
  });

  test('throws if the reference cannot be resolved', () => {
    const message = 'Cannot resolve JSON Schema reference: ';

    expect(() => fromJSONSchema({ $ref: '#/$defs/Aaa' })).toThrow(message + '#/$defs/Aaa');
    expect(() => fromJSONSchema({ $ref: '#aaa' })).toThrow(message + '#aaa');
    expect(() => fromJSONSchema({ $ref: 'aaa.json' })).toThrow(message + 'aaa.json');
    expect(() => fromJSONSchema({ $ref: 'aaa.json#/$defs/Aaa', $defs: { Aaa: {} } })).toThrow(message);
    expect(() => fromJSONSchema({ $ref: '#/toString' })).toThrow(message + '#/toString');
  });
});

describe('default values', () => {
  test('replaces absent properties', () => {
    const schema = {
      type: 'object',
      properties: { key1: { type: 'string', default: 'aaa' }, key2: { default: null }, key3: { type: 'string' } },
      required: ['key1'],
    };

    expect(fromJSONSchema(schema).parse({})).toEqual({ key1: 'aaa', key2: null });
    expect(fromJSONSchema(schema).parse({ key1: 'bbb', key2: 111 })).toEqual({ key1: 'bbb', key2: 111 });
  });

  test('uses the default value of a referenced schema', () => {
    const schema = {
      properties: { key1: { $ref: '#/$defs/Aaa' }, key2: { $ref: '#/$defs/Aaa', default: 'bbb' } },
      $defs: { Aaa: { type: 'string', default: 'aaa' } },
    };

    expect(fromJSONSchema(schema).parse({})).toEqual({ key1: 'aaa', key2: 'bbb' });
  });

  test('uses the default value of a nullable reference and of a reference in allOf', () => {
    const schema = {
      properties: { key1: { allOf: [{ $ref: '#/$defs/Aaa' }] }, key2: { $ref: '#/$defs/Aaa', nullable: true } },
      $defs: { Aaa: { type: 'string', default: 'aaa' } },
    };

    expect(fromJSONSchema(schema).parse({})).toEqual({ key1: 'aaa', key2: 'aaa' });
    expect(fromJSONSchema(schema).parse({ key2: null })).toEqual({ key1: 'aaa', key2: null });
  });

  test('does not require a nullable property that does not have a default value', () => {
    expect(getIssues({ properties: { key1: { enum: ['aaa'], nullable: true } } }, {})).toBeNull();
  });

  test('applies default values of nested properties to a default value', () => {
    const defaultValue = {};
    const schema = {
      properties: {
        key1: { type: 'object', default: defaultValue, properties: { key2: { type: 'number', default: 111 } } },
      },
    };

    expect(fromJSONSchema(schema).parse({})).toEqual({ key1: { key2: 111 } });
    expect(defaultValue).toEqual({});
  });

  test('uses an invalid default value as is', () => {
    const schema = { properties: { key1: { type: 'number', default: [] }, key2: { type: 'number', default: 'aaa' } } };

    expect(fromJSONSchema(schema).parse({})).toEqual({ key1: [], key2: 'aaa' });
  });

  test('uses the default value of a referenced schema only if there are no other constraints', () => {
    const schema = {
      properties: { key1: { $ref: '#/$defs/Aaa', minLength: 1 } },
      $defs: { Aaa: { type: 'string', default: 'aaa' } },
    };

    expect(fromJSONSchema(schema).parse({})).toEqual({});
    expect(getIssues(schema, { key1: '' })).toEqual([[CODE_STRING_MIN, 'key1']]);
    expect(getIssues({ ...schema, required: ['key1'] }, {})).toEqual([[CODE_ANY_DENY, 'key1']]);
  });

  test('ignores the default value of a recursive reference', () => {
    const schema = { type: 'object', default: { key2: 111 }, properties: { key1: { $ref: '#' } } };

    expect(fromJSONSchema(schema).parse(undefined)).toEqual({ key2: 111 });
    expect(fromJSONSchema(schema).parse({ key1: {} })).toEqual({ key1: {} });
    expect(getIssues({ ...schema, required: ['key1'] }, {})).toEqual([[CODE_ANY_DENY, 'key1']]);
    expect(getIssues({ ...schema, required: ['key1'] }, undefined)).toBeNull();
  });

  test('does not change the meaning of a schema that conforms the meta-schema', () => {
    // The meta-schema is recursive and its default value is true, but { not: true } doesn't allow any value
    const metaSchema = new Ajv().getSchema('http://json-schema.org/draft-07/schema')!.schema as JSONSchema;

    expect(fromJSONSchema(metaSchema).parse({ type: 'string' })).not.toHaveProperty('not');
    expect(getIssues(metaSchema, { not: { type: 'aaa' } })).toEqual([[CODE_TYPE_ENUM, 'not', 'type']]);
  });

  test('does not expand the default value of a recursive schema infinitely', () => {
    const schema = {
      $ref: '#/$defs/Aaa',
      $defs: {
        Aaa: {
          type: 'object',
          default: {},
          properties: { key1: { type: 'object', $ref: '#/$defs/Aaa' } },
          required: ['key1'],
        },
      },
    };

    expect(getIssues(schema, {})).toEqual([[CODE_TYPE_OBJECT, 'key1']]);
    expect(fromJSONSchema(schema).parse(undefined)).toEqual({});
  });

  test('replaces absent properties of nested values', () => {
    const schema = {
      type: 'object',
      patternProperties: { '^key': { properties: { key2: { default: 111 } } } },
      allOf: [{ properties: { key3: { default: 222 } } }],
    };
    const value = { key1: {} };

    expect(fromJSONSchema(schema).parse(value)).toEqual({ key1: { key2: 111 }, key3: 222 });
    expect(value).toEqual({ key1: {} });

    const tupleSchema = { type: 'array', prefixItems: [{ properties: { key1: { default: 111 } } }] };

    expect(fromJSONSchema(tupleSchema).parse([{}])).toEqual([{ key1: 111 }]);
  });
});

test('raises issues with messages', () => {
  const getMessage = (schema: JSONSchema, value: unknown) => {
    const result = fromJSONSchema(schema).try(value);

    return result.ok ? null : result.issues[0].message;
  };

  expect(getMessage({ type: 'string', minLength: 3 }, 'aa')).toBe('Must have the minimum length of 3');
  expect(getMessage({ type: 'string', maxLength: 1 }, 'aa')).toBe('Must have the maximum length of 1');
  expect(getMessage({ type: 'number', multipleOf: 2 }, 3)).toBe('Must be a multiple of 2');
  expect(getMessage({ uniqueItems: true }, [1, 1])).toBe('Must have unique items');
  expect(getMessage({ contains: false, minContains: 2 }, [])).toBe('Must include at least 2 matching values');
  expect(getMessage({ contains: true, maxContains: 1 }, [1, 2])).toBe('Must include at most 1 matching values');
  expect(getMessage({ oneOf: [true, true] }, 'aaa')).toBe('Must conform exactly one shape');
});

test('adds annotations', () => {
  const shape = fromJSONSchema({ type: 'string', title: 'aaa', description: 'bbb', deprecated: true, xxx: 111 });

  expect(shape.annotations).toEqual({ title: 'aaa', description: 'bbb', deprecated: true });
});

test('throws if a keyword is not supported', () => {
  expect(() => fromJSONSchema({ unevaluatedProperties: false })).toThrow(
    'Unsupported JSON Schema keyword: unevaluatedProperties'
  );
  expect(() => fromJSONSchema({ items: { $dynamicRef: '#aaa' } })).toThrow(
    'Unsupported JSON Schema keyword: $dynamicRef'
  );
  expect(() => fromJSONSchema({ unevaluatedItems: true })).not.toThrow();
});

test('restores the schema from the shape', () => {
  const schema = {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    type: 'object',
    properties: {
      key1: { type: 'string', minLength: 1, maxLength: 5, pattern: '^a', description: 'aaa' },
      key2: { type: 'integer', minimum: 0, exclusiveMaximum: 9, multipleOf: 0.5, default: 3 },
      key3: { type: ['string', 'null'], enum: ['aaa', 'bbb', null] },
      key4: { type: 'array', prefixItems: [{ type: 'string' }], items: { type: 'number' }, minItems: 1, maxItems: 5 },
      key5: {
        anyOf: [
          { type: 'string', format: 'uri' },
          { type: 'array', contains: { type: 'string', const: 'aaa' } },
        ],
      },
      key6: { type: 'array', items: { $ref: '#' } },
      key7: { type: 'object', additionalProperties: { not: { type: 'string' } }, minProperties: 1 },
      key8: {},
    },
    required: ['key1', 'key8'],
    additionalProperties: false,
  };

  expect(toJSONSchema(fromJSONSchema(schema))).toEqual(schema);
});

test('accepts the same values as AJV', () => {
  const schemas: JSONSchema[] = [
    { type: ['integer', 'string'], minimum: 2, maxLength: 3 },
    { minimum: 2, maxLength: 3, uniqueItems: true, properties: { key1: { type: 'number' } } },
    { type: 'array', prefixItems: [{ type: 'number' }, { type: 'string' }], items: false },
    { type: 'object', patternProperties: { '1$': { type: 'number' } }, additionalProperties: { type: 'array' } },
    { oneOf: [{ required: ['key1'] }, { required: ['key2'] }] },
    { if: { type: 'object' }, then: { minProperties: 2 }, else: { not: { type: ['null', 'boolean'] } } },
    { properties: { key2: { items: { $ref: '#' } } }, dependentRequired: { key2: ['key1'] }, type: 'object' },
    { enum: [1, 'aaa', [1, 'aaa'], { key1: 1 }] },
  ];

  const values = [
    null,
    true,
    0,
    1,
    2.5,
    4,
    '',
    'aaa',
    'aaaa',
    [],
    [1],
    [1, 'aaa'],
    [1, 1],
    [1, 'aaa', 1],
    {},
    { key1: 1 },
    { key1: 'aaa' },
    { key2: [] },
    { key1: 1, key2: [] },
    { key1: 1, key2: [{ key1: 1 }] },
    { key1: 1, key2: [{ key2: [] }] },
  ];

  for (let i = 0; i < schemas.length; ++i) {
    const validate = new Ajv2020({ strict: false }).compile(schemas[i]);
    const expected = values.map(value => validate(value));

    // Both outcomes must be covered
    expect(new Set(expected).size).toBe(2);

    expect(values.map(value => isValid(schemas[i], value))).toEqual(expected);
  }
});
