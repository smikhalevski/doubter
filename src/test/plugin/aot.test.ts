import { describe, expect, test, vi } from 'vitest';
import {
  CODE_ANY_REFINE,
  CODE_TYPE_ARRAY,
  CODE_TYPE_BIGINT,
  CODE_TYPE_BOOLEAN,
  CODE_TYPE_CONST,
  CODE_TYPE_NUMBER,
  CODE_TYPE_OBJECT,
  CODE_TYPE_STRING,
  CODE_TYPE_UNION,
  ERROR_ASYNC_SIGNATURE,
  ERROR_SYNC_UNSUPPORTED,
} from '../../main/constants.ts';
import { ObjectShape, ReadonlyShape, StringShape } from '../../main/core.ts';
import * as d from '../../main/index.ts';
import { ok } from '../../main/internal/shapes.ts';
import '../../main/plugin/aot.ts';
// Runs ObjectShape tests with runtime code evaluation enabled
import '../shape/ObjectShape.test.ts';

const getCodes = (result: d.Err | d.Ok) => (result.ok ? null : result.issues.map(issue => [issue.code, issue.path]));

test('compiles object shapes that do not have an index signature', () => {
  const shape = new ObjectShape({ key1: new StringShape() }, null);

  // Compiled functions are anonymous
  expect(shape['_applyRestUnchecked'].name).toBe('');
  expect(shape.exact()['_applyRestChecked'].name).toBe('');
  expect(shape.strip()['_applyRestUnchecked'].name).toBe('');
  expect(shape.rest(new StringShape())['_applyRestChecked'].name).toBe('_applyRestChecked');
});

test('compiles a shape once', () => {
  const shape1 = new ObjectShape({ key1: new StringShape() }, null);
  const shape2 = shape1.exact();

  expect(shape1.parse).toBe(shape1.parse);
  expect(shape1['_applyRestUnchecked']).toBe(shape1['_applyRestUnchecked']);
  expect(shape2['_applyRestChecked']).toBe(shape2['_applyRestChecked']);
});

test('does not compile shapes that override _apply', () => {
  class MockShape extends StringShape {
    protected _apply() {
      return ok('bbb');
    }
  }

  const shape = new MockShape();

  expect(shape.parse('aaa')).toBe('bbb');
  expect(d.object({ key1: shape }).parse({ key1: 'aaa' })).toEqual({ key1: 'bbb' });
  expect(d.or([d.number(), shape]).parse('aaa')).toBe('bbb');
});

test('does not compile async shapes', async () => {
  const shape = d.object({ key1: d.string().alterAsync(value => Promise.resolve(value + 'x')) });

  expect(() => shape.parse({ key1: 'aaa' })).toThrow(new Error(ERROR_SYNC_UNSUPPORTED));
  await expect(shape.parseAsync({ key1: 'aaa' })).resolves.toEqual({ key1: 'aaax' });
});

test('returns a valid input as is', () => {
  const input = { key1: 'aaa', key2: [{ key3: 111 }], key4: new Map([['bbb', new Set([222])]]) };
  const shape = d.object({
    key1: d.string().min(1),
    key2: d.array(d.object({ key3: d.number().optional(333) })),
    key4: d.map(d.string(), d.set(d.number())),
  });

  expect(shape.parse(input)).toBe(input);
  expect(shape.try(input)).toEqual({ ok: true, value: input });
  expect(shape.parseOrDefault(input)).toBe(input);
});

test('returns the default value without raising issues', () => {
  const messageMock = vi.fn(() => 'aaa');
  const shape = d.object({ key1: d.string(messageMock), key2: d.number().min(5, messageMock) });

  expect(shape.parseOrDefault({ key1: 'bbb', key2: 5 }, 'ccc')).toEqual({ key1: 'bbb', key2: 5 });
  expect(shape.parseOrDefault({ key1: 111, key2: 5 }, 'ccc')).toBe('ccc');
  expect(shape.parseOrDefault({ key1: 'bbb', key2: 1 }, 'ccc')).toBe('ccc');
  expect(shape.readonly().parseOrDefault({ key1: 111, key2: 5 }, 'ccc')).toBe('ccc');
  expect(messageMock).not.toHaveBeenCalled();

  expect(getCodes(shape.try({ key1: 111, key2: 1 }))).toEqual([
    [CODE_TYPE_STRING, ['key1']],
    ['number.gte', ['key2']],
  ]);
  expect(messageMock).toHaveBeenCalledTimes(2);
});

test('returns the default value only if the input cannot be coerced', () => {
  const shape = d.const(111).coerce();

  expect(shape.parseOrDefault('111', 222)).toBe(111);
  expect(shape.parseOrDefault('aaa', 222)).toBe(222);
  expect(d.object({ key1: shape }).parseOrDefault({ key1: '111' }, 222)).toEqual({ key1: 111 });
  expect(d.object({ key1: shape }).parseOrDefault({ key1: 'aaa' }, 222)).toBe(222);
});

describe('operations', () => {
  test('calls callbacks once', () => {
    const cbMock1 = vi.fn(value => value + 'x');
    const cbMock2 = vi.fn(() => true);
    const cbMock3 = vi.fn(value => value.length);

    const shape = d.object({
      key1: d.string().alter(cbMock1, { param: 111 }),
      key2: d.string().refine(cbMock2),
      key3: d.string().convert(cbMock3),
      key4: d.number(),
    });

    expect(shape.parse({ key1: 'aaa', key2: 'bbb', key3: 'ccc', key4: 222 })).toEqual({
      key1: 'aaax',
      key2: 'bbb',
      key3: 3,
      key4: 222,
    });

    expect(cbMock1).toHaveBeenCalledTimes(1);
    expect(cbMock1).toHaveBeenNthCalledWith(1, 'aaa', 111, {});
    expect(cbMock2).toHaveBeenCalledTimes(1);
    expect(cbMock2).toHaveBeenNthCalledWith(1, 'bbb', undefined, {});
    expect(cbMock3).toHaveBeenCalledTimes(1);
    expect(cbMock3).toHaveBeenNthCalledWith(1, 'ccc', {});
  });

  test('calls callbacks once if there is an invalid property', () => {
    const cbMock1 = vi.fn(value => value + 'x');
    const cbMock2 = vi.fn(() => false);

    const shape = d.object({
      key1: d.string().alter(cbMock1),
      key2: d.string(),
      key3: d.string().refine(cbMock2),
    });

    expect(getCodes(shape.try({ key1: 'aaa', key2: 111, key3: 'bbb' }))).toEqual([
      [CODE_TYPE_STRING, ['key2']],
      [CODE_ANY_REFINE, ['key3']],
    ]);

    expect(cbMock1).toHaveBeenCalledTimes(1);
    expect(cbMock2).toHaveBeenCalledTimes(1);
  });

  test('respects the operation tolerance', () => {
    const shape = d
      .string()
      .refine(() => false, { code: 'aaa' })
      .refine(() => false, { code: 'bbb', tolerance: 'skip' })
      .refine(() => false, { code: 'ccc', tolerance: 'abort' });

    expect(getCodes(shape.try('xxx'))).toEqual([['aaa', undefined]]);
    expect(getCodes(shape.refine(() => false, { code: 'ddd' }).try('xxx'))).toEqual([['aaa', undefined]]);
    expect(
      getCodes(
        d
          .string()
          .refine(() => false, { code: 'aaa' })
          .min(5)
          .try('xxx')
      )
    ).toEqual([
      ['aaa', undefined],
      ['string.min', undefined],
    ]);
    expect(
      getCodes(
        d
          .string()
          .refine(() => false, { code: 'aaa' })
          .min(5)
          .try('xxx', { maxIssues: 1 })
      )
    ).toEqual([['aaa', undefined]]);
  });

  test('applies a check to the altered value', () => {
    const cbMock = vi.fn(value => value.trim());
    const shape = d.string().alter(cbMock).min(2);

    expect(shape.parse(' aa ')).toBe('aa');
    expect(getCodes(shape.try(' a '))).toEqual([['string.min', undefined]]);
    expect(cbMock).toHaveBeenCalledTimes(2);
  });

  test('alters the output of the previous alteration', () => {
    const shape = d
      .string()
      .alter(value => value + 'b')
      .alter((value, param) => value + param, { param: 'c' });

    expect(shape.parse('a')).toBe('abc');
    expect(shape.try('a')).toEqual({ ok: true, value: 'abc' });
    expect(shape.parseOrDefault('a')).toBe('abc');
  });

  test('does not clone an object if an altered property is equal to the input property', () => {
    const shape = d.object({ key1: d.string().toLowerCase(), key2: d.array(d.string().trim()) });

    const input1 = { key1: 'aaa', key2: ['bbb'] };
    const input2 = { key1: 'AAA', key2: [' bbb '] };

    expect(shape.parse(input1)).toBe(input1);
    expect(shape.parse(input2)).toEqual(input1);
    expect(input2).toEqual({ key1: 'AAA', key2: [' bbb '] });
  });

  test('applies operations after an alteration has failed', () => {
    const cbMock = vi.fn(() => false);

    const shape = d
      .string()
      .alter(() => {
        throw new d.ValidationError([{ code: 'aaa' }]);
      })
      .refine(cbMock, { code: 'bbb' });

    expect(getCodes(shape.try('xxx'))).toEqual([
      ['aaa', undefined],
      ['bbb', undefined],
    ]);
    expect(cbMock).toHaveBeenCalledTimes(1);
    expect(cbMock).toHaveBeenNthCalledWith(1, 'xxx', undefined, {});

    expect(getCodes(shape.try('xxx', { maxIssues: 1 }))).toEqual([['aaa', undefined]]);
    expect(cbMock).toHaveBeenCalledTimes(1);
  });

  test('does not apply operations after the maximum number of issues is reached', () => {
    const cbMock = vi.fn(() => false);

    const shape = d
      .string()
      .refine(() => false, { code: 'aaa' })
      .refine(() => false, { code: 'bbb' })
      .refine(cbMock, { code: 'ccc' });

    expect(getCodes(shape.try('xxx', { maxIssues: 2 }))).toEqual([
      ['aaa', undefined],
      ['bbb', undefined],
    ]);
    expect(cbMock).not.toHaveBeenCalled();
  });

  test('keeps issues of a callback that exceed the maximum number of issues', () => {
    const shape = d.string().check(() => [{ code: 'aaa' }, { code: 'bbb' }, { code: 'ccc' }]);

    expect(shape.try('xxx', { maxIssues: 2 })).toEqual({
      ok: false,
      issues: [{ code: 'aaa' }, { code: 'bbb' }, { code: 'ccc' }],
    });
    expect(() => shape.parse('xxx', { maxIssues: 2 })).toThrow(
      new d.ValidationError([{ code: 'aaa' }, { code: 'bbb' }, { code: 'ccc' }])
    );
  });

  test('does not apply operations after an alteration with the abort tolerance has failed', () => {
    const cbMock = vi.fn(() => false);

    const shape = d
      .string()
      .alter(
        () => {
          throw new d.ValidationError([{ code: 'aaa' }]);
        },
        { tolerance: 'abort' }
      )
      .refine(cbMock);

    expect(getCodes(shape.try('xxx'))).toEqual([['aaa', undefined]]);
    expect(cbMock).not.toHaveBeenCalled();
  });

  test('does not apply an alteration with the skip tolerance if there are issues', () => {
    const cbMock = vi.fn(value => value);

    const shape = d
      .string()
      .refine(() => false, { code: 'aaa' })
      .alter(cbMock, { tolerance: 'skip' });

    expect(getCodes(shape.try('xxx'))).toEqual([['aaa', undefined]]);
    expect(cbMock).not.toHaveBeenCalled();
  });

  test('rethrows an error thrown by an alteration', () => {
    const shape = d.string().alter(() => {
      throw new Error('expected');
    });

    expect(() => shape.parse('xxx')).toThrow(new Error('expected'));
    expect(() => shape.try('xxx')).toThrow(new Error('expected'));
  });

  test('applies a check to the changed value once', () => {
    const shape = d.array(d.string().replace('aaa', 'bbb').replace('bbb', 'ccc')).max(1);

    expect(shape.parse(['aaa'])).toEqual(['bbb']);
    expect(shape.try(['aaa', 'aaa'])).toEqual({
      ok: false,
      issues: [{ code: 'array.max', input: ['bbb', 'bbb'], message: 'Must have the maximum length of 1', param: 1 }],
    });
  });

  test('captures validation errors', () => {
    const cb = () => {
      throw new d.ValidationError([{ code: 'aaa', path: ['key2'] }]);
    };

    expect(getCodes(d.object({ key1: d.any().alter(cb) }).try({}))).toEqual([['aaa', ['key1', 'key2']]]);
    expect(getCodes(d.object({ key1: d.any().convert(cb) }).try({}))).toEqual([['aaa', ['key1', 'key2']]]);
  });

  test('does not mutate issues returned from callbacks', () => {
    const issues = [Object.freeze({ code: 'xxx' })];

    const shape = d.object({
      key1: d.string().addOperation(() => issues),
      key2: d
        .string()
        .addOperation(() => issues)
        .addOperation(() => issues),
    });

    shape.try({ key1: 'aaa', key2: 'bbb' });

    expect(getCodes(shape.try({ key1: 'aaa', key2: 'bbb' }))).toEqual([
      ['xxx', ['key1']],
      ['xxx', ['key2']],
      ['xxx', ['key2']],
    ]);

    expect(issues).toEqual([{ code: 'xxx' }]);
  });

  test('ignores an empty array of issues returned from a callback', () => {
    const cbMock = vi.fn(() => null);
    const shape = d.object({
      key1: d
        .string()
        .addOperation(() => [])
        .addOperation(cbMock),
    });

    expect(shape.try({ key1: 'aaa' })).toEqual({ ok: true, value: { key1: 'aaa' } });
    expect(cbMock).toHaveBeenCalledTimes(1);
  });
});

describe('wrappers', () => {
  test('compares with NaN', () => {
    expect(d.const(NaN).parse(NaN)).toBe(NaN);
    expect(d.enum([111, NaN]).parse(NaN)).toBe(NaN);
    expect(d.number().replace(NaN, 0).parse(NaN)).toBe(0);
    expect(d.number().deny(NaN).try(NaN).ok).toBe(false);
    expect(d.array(d.string().replace('aaa', NaN)).parse(['aaa', 'bbb'])).toEqual([NaN, 'bbb']);
    expect(d.number().optional(-0).parse(undefined)).toBe(-0);
  });

  test('raises an issue if there are no enum values or union options', () => {
    expect(getCodes(new d.EnumShape([]).try('aaa'))).toEqual([['type.enum', undefined]]);
    expect(getCodes(new d.UnionShape([]).try('aaa'))).toEqual([[CODE_TYPE_UNION, undefined]]);
  });

  test('replaces, denies and catches nested values', () => {
    const shape = d.object({
      key1: d.string().optional('aaa'),
      key2: d.string().nullable().deny('bbb'),
      key3: d.string().catch('ccc'),
      key4: d.string().optional(),
    });

    expect(shape.parse({ key2: null, key3: 111 })).toEqual({ key1: 'aaa', key2: null, key3: 'ccc' });
    expect(getCodes(shape.try({ key1: null, key2: 'bbb', key4: null }))).toEqual([
      [CODE_TYPE_STRING, ['key1']],
      ['any.deny', ['key2']],
      [CODE_TYPE_STRING, ['key4']],
    ]);
  });

  test('catches only invalid objects', () => {
    const shape = d.object({ key1: d.number() });

    expect(shape.strip().catch('aaa').parse({ key1: 111, key2: 'bbb' })).toEqual({ key1: 111 });
    expect(shape.strip().catch('aaa').parse({ key1: 'bbb' })).toBe('aaa');
    expect(shape.rest(d.string()).catch('aaa').parse({ key1: 111, key2: 'bbb' })).toEqual({ key1: 111, key2: 'bbb' });
    expect(shape.rest(d.string()).catch('aaa').parse({ key1: 111, key2: 222 })).toBe('aaa');
  });

  test('changes several properties', () => {
    const shape = d.any().replace(111, 222);
    const objectShape = d.object({ key1: shape, key2: shape, key3: shape });

    expect(Object.entries(objectShape.parse({ key3: 111, key1: 111 }))).toEqual([
      ['key3', 222],
      ['key1', 222],
    ]);
    expect(objectShape.rest(shape).parse({ key1: 111, key4: 111, key5: 111 })).toEqual({
      key1: 222,
      key4: 222,
      key5: 222,
    });
  });

  test('does not add absent keys to a stripped object', () => {
    const shape = d.object({
      key1: d.or([d.string(), d.undefined()]),
      key2: d.string().catch(),
      key3: d.any(),
      key4: d.enum([111, undefined]),
      key5: d.undefined(),
    });

    expect(Object.keys(shape.strip().parse({ key6: 111 }))).toEqual([]);
    expect(Object.keys(shape.strip().parse({ key4: undefined, key6: 111, key3: undefined }))).toEqual(['key3', 'key4']);
  });

  test('does not add absent keys of replaced, denied and piped values to a stripped object', () => {
    const shape = d
      .object({
        key1: d.string().catch().nullable(),
        key2: d.undefined().nullable(),
        key3: d.any().deny(null),
        key4: d.string().optional().to(d.any()),
        key5: d.string().nullable(),
      })
      .strip();

    expect(Object.keys(shape.parse({ key5: null, key6: 111 }))).toEqual(['key5']);
    expect(Object.keys(shape.parse({ key5: 'aaa', key6: 111, key3: undefined }))).toEqual(['key3', 'key5']);
  });

  test('changes values of a record', () => {
    const shape = d.record(d.any().replace(111, 222));
    const input = { key1: 'aaa', key2: 111, key3: NaN, key4: 111 };

    expect(shape.parse(input)).toEqual({ key1: 'aaa', key2: 222, key3: NaN, key4: 222 });
    expect(d.object({ key5: shape }).parse({ key5: input }).key5).toEqual(shape.parse(input));
    expect(d.or([d.number(), shape]).parse(input)).toEqual(shape.parse(input));
    expect(input).toEqual({ key1: 'aaa', key2: 111, key3: NaN, key4: 111 });

    const unchangedInput = { key1: NaN, key2: 'aaa' };

    expect(shape.parse(unchangedInput)).toBe(unchangedInput);
  });

  test('changes keys of records and maps, and items of sets', () => {
    const shape = d.string().replace('aaa', 'bbb');

    const objectShape = d.object({
      key1: d.record(shape, d.number()),
      key2: d.map(shape, d.number()),
      key3: d.map(d.number(), shape),
      key4: d.set(shape),
    });

    expect(
      objectShape.parse({
        key1: { aaa: 111 },
        key2: new Map([['aaa', 111]]),
        key3: new Map([[111, 'aaa']]),
        key4: new Set(['aaa']),
      })
    ).toEqual({
      key1: { bbb: 111 },
      key2: new Map([['bbb', 111]]),
      key3: new Map([[111, 'bbb']]),
      key4: new Set(['bbb']),
    });
  });

  test('denies both the input and the changed value', () => {
    const shape = d.any().replace(111, 222);

    expect(shape.deny(111).try(111).ok).toBe(false);
    expect(shape.deny(222).try(111).ok).toBe(false);
    expect(shape.deny(222).try(222).ok).toBe(false);
    expect(shape.deny(333).parse(111)).toBe(222);
  });

  test('excludes values that conform a shape', () => {
    const shape = d
      .string()
      .trim()
      .not(d.enum(['aaa', 'bbb']));

    expect(shape.parse(' ccc ')).toBe('ccc');
    expect(shape.parseOrDefault(' ccc ')).toBe('ccc');
    expect(getCodes(shape.try(' aaa '))).toEqual([['any.exclude', undefined]]);
    expect(getCodes(shape.try(111))).toEqual([[CODE_TYPE_STRING, undefined]]);
    expect(d.object({ key1: shape }).parse({ key1: ' ccc ' })).toEqual({ key1: 'ccc' });
    expect(getCodes(d.object({ key1: shape }).try({ key1: 'bbb' }))).toEqual([['any.exclude', ['key1']]]);
    expect(d.or([shape, d.number()]).parse('ccc')).toBe('ccc');
    expect(d.or([shape, d.number()]).try('aaa').ok).toBe(false);
    expect(shape.not(d.const('ccc')).try('ccc').ok).toBe(false);
  });

  test('does not change the output with the excluded shape', () => {
    const shape = d.any().not(d.object({ key1: d.number().coerce().gt(5) }).strip());
    const input = { key1: '3', key2: 'aaa' };

    expect(shape.parse(input)).toBe(input);
    expect(shape.try({ key1: '7', key2: 'aaa' }).ok).toBe(false);
  });

  test('excludes values that can be coerced', () => {
    const shape = d.string().not(d.const(111).coerce());

    expect(shape.parse('222')).toBe('222');
    expect(shape.try('111').ok).toBe(false);
    expect(d.object({ key1: shape }).try({ key1: '111' }).ok).toBe(false);
  });

  test('calls callbacks of the excluded shape once', () => {
    const cbMock = vi.fn(value => value === 'aaa');
    const shape = d.object({ key1: d.string().not(d.string().refine(cbMock)) });

    expect(shape.parse({ key1: 'bbb' })).toEqual({ key1: 'bbb' });
    expect(cbMock).toHaveBeenCalledTimes(1);

    expect(getCodes(shape.try({ key1: 'aaa' }))).toEqual([['any.exclude', ['key1']]]);
    expect(cbMock).toHaveBeenCalledTimes(2);
  });

  test('applies each of intersected shapes to the input', () => {
    const shape = d.and([d.any().replace(111, 222), d.any().replace(222, 333)]);

    expect(shape.parse(444)).toBe(444);
    expect(shape.try(111).ok).toBe(false);
    expect(d.object({ key1: shape }).try({ key1: 111 }).ok).toBe(false);
  });

  test('does not catch values that can be coerced', () => {
    const shape = d.const(111).coerce();

    expect(shape.catch(222).parse('111')).toBe(111);
    expect(shape.catch(222).parse('aaa')).toBe(222);
    expect(d.object({ key1: shape }).catch(222).parse({ key1: '111' })).toEqual({ key1: 111 });
    expect(
      d
        .object({ key1: d.object({ key2: shape }) })
        .catch(222)
        .parse({ key1: { key2: '111' } })
    ).toEqual({
      key1: { key2: 111 },
    });

    expect(d.or([d.object({ key1: shape }), d.object({ key1: d.any() })]).parse({ key1: '111' })).toEqual({
      key1: 111,
    });
  });

  test('pipes the output of the first shape to the second one', () => {
    const shape = d
      .string()
      .convert(value => value.length)
      .to(d.number().gt(2));

    expect(shape.parse('aaa')).toBe(3);
    expect(getCodes(shape.try('aa'))).toEqual([['number.gt', undefined]]);
    expect(getCodes(shape.try(111))).toEqual([[CODE_TYPE_STRING, undefined]]);
  });

  test('freezes nested values', () => {
    const shape = d.object({
      key1: d.object({ key2: d.string().trim() }).readonly(),
      key3: d.array(d.number()).readonly(),
    });

    const input = { key1: { key2: ' aaa ' }, key3: [111] };
    const output = shape.parse(input);

    expect(output).toEqual({ key1: { key2: 'aaa' }, key3: [111] });
    expect(Object.isFrozen(output.key1)).toBe(true);
    expect(Object.isFrozen(output.key3)).toBe(true);
    expect(Object.isFrozen(input.key1)).toBe(false);
    expect(Object.isFrozen(input.key3)).toBe(false);
    expect(getCodes(shape.try({ key1: {}, key3: [111] }))).toEqual([[CODE_TYPE_STRING, ['key1', 'key2']]]);
  });

  test('freezes union options, and values of records and arrays', () => {
    const shape = d.object({ key1: d.string().trim() }).readonly();

    const input1 = { key1: 'aaa' };
    const input2 = { key1: ' aaa ' };

    const outputs = [
      d.or([d.string(), shape]).parse(input1),
      d.or([d.string(), shape]).parse(input2),
      d.record(shape).parse({ key2: input1 }).key2,
      d.array(shape.nullable()).parse([null, input2])[1],
    ];

    for (let i = 0; i < outputs.length; ++i) {
      expect(outputs[i]).toEqual({ key1: 'aaa' });
      expect(Object.isFrozen(outputs[i])).toBe(true);
    }

    expect(input1).toEqual({ key1: 'aaa' });
    expect(input2).toEqual({ key1: ' aaa ' });
    expect(Object.isFrozen(input1)).toBe(false);
    expect(Object.isFrozen(input2)).toBe(false);

    const input3 = [111];
    const output3 = d.or([d.string(), d.array(d.number()).readonly()]).parse(input3);

    expect(output3).toEqual([111]);
    expect(Object.isFrozen(output3)).toBe(true);
    expect(Object.isFrozen(input3)).toBe(false);
  });

  test('does not freeze an object that has a custom prototype and the constructor key', () => {
    const input = Object.create({}, { constructor: { value: Object } });

    expect(new ReadonlyShape(d.any()).parse(input)).toBe(input);
    expect(Object.isFrozen(input)).toBe(false);
  });

  test('coerces nested values', () => {
    const shape = d.array(d.number().coerce());

    expect(shape.parse(['111', 222, true])).toEqual([111, 222, 1]);
    expect(getCodes(shape.try(['aaa', 111]))).toEqual([[CODE_TYPE_NUMBER, [0]]]);
    expect(getCodes(shape.try(['', 111]))).toEqual([[CODE_TYPE_NUMBER, [0]]]);
    expect(getCodes(shape.try([' ', 111]))).toEqual([[CODE_TYPE_NUMBER, [0]]]);
    expect(getCodes(d.array(d.bigint().coerce()).try([' ', '111']))).toEqual([[CODE_TYPE_BIGINT, [0]]]);
    expect(d.number().coerce().catch(222).parse('111')).toBe(111);
  });

  test('parses recursive objects', () => {
    interface Node {
      value: string;
      children?: Node[];
    }

    const shape: d.Shape<Node> = d.object({
      value: d.string().trim(),
      children: d.array(d.lazy(() => shape)).optional(),
    });

    expect(shape.parse({ value: ' aaa', children: [{ value: 'bbb ' }] })).toEqual({
      value: 'aaa',
      children: [{ value: 'bbb' }],
    });
  });
});

describe('objects', () => {
  const keys = Array.from({ length: 20 }, (_, index) => 'key' + index);
  const manyKeys = Object.fromEntries(keys.map(key => [key, 'aaa']));
  const manyShapes = Object.fromEntries(keys.map(key => [key, d.string()]));

  test('checks functions, promises, and absent properties', () => {
    const shape = d.object({ key1: d.fn(), key2: d.promise(), key3: d.never().optional() });
    const input = { key1: () => undefined, key2: Promise.resolve(111) };

    expect(shape.parse(input)).toBe(input);
    expect(shape.parseOrDefault(input)).toBe(input);
    expect(getCodes(shape.try({ key1: 111, key2: 222, key3: 333 }))).toEqual([
      ['type.function', ['key1']],
      ['type.promise', ['key2']],
      ['type.never', ['key3']],
    ]);
  });

  test('does not change the input', () => {
    const input = Object.freeze({ key1: 'aaa', key3: 'bbb' });
    const shape = d.object({ key1: d.string().convert(value => value.length), key2: d.number().optional(111) });

    expect(shape.parse(input)).toEqual({ key1: 3, key2: 111, key3: 'bbb' });
    expect(shape.strip().parse(input)).toEqual({ key1: 3, key2: 111 });
  });

  test('strips unknown keys and applies defaults', () => {
    const shape = d.object({ key1: d.string(), key2: d.number().optional(111) }).strip();

    expect(shape.parse({ key1: 'aaa' })).toEqual({ key1: 'aaa', key2: 111 });
    expect(shape.parse({ key1: 'aaa', key3: 'bbb' })).toEqual({ key1: 'aaa', key2: 111 });
    expect(shape.parse({ key1: 'aaa', key2: 222, key3: 'bbb' })).toEqual({ key1: 'aaa', key2: 222 });
  });

  test('returns the input if callbacks do not change properties', () => {
    const input = { key1: NaN, key2: 'aaa' };

    expect(d.object({ key1: d.any().alter(value => value), key2: d.any().refine(() => true) }).parse(input)).toBe(
      input
    );
  });

  test('raises an issue if the input is not an object', () => {
    const shape = d.object({ key1: d.any().alter(value => value) });
    const parentShape = d.object({ key1: d.object({ key2: d.any() }) });

    for (const input of [null, 'aaa', [111]]) {
      expect(getCodes(shape.try(input))).toEqual([[CODE_TYPE_OBJECT, undefined]]);
      expect(getCodes(parentShape.try({ key1: input }))).toEqual([[CODE_TYPE_OBJECT, ['key1']]]);
    }
  });

  test('does not mistake user strings for generated code', () => {
    for (const str of [
      'has0 = ',
      'item0Input = ',
      'item0 = ',
      'output = ',
      '/*unconvertible*/',
      '/*inexact*/',
      '"\\\n',
    ]) {
      const input = { [str]: str };
      const shape = d.object({ [str]: d.const(str) });

      expect(shape.parse(input)).toBe(input);
      expect(shape.exact().parse(input)).toBe(input);
      expect(shape.strip().parse({ ...input, bbb: 111 })).toEqual(input);
      expect(d.object({ [str]: d.string().optional(str) }).parse({})).toEqual(input);
    }
  });

  test('preserves the prototype and inherited keys', () => {
    class Foo {
      key1 = 'aaa';
    }

    const shape = d.object({ key1: d.string(), key2: d.number().optional(111) });

    expect(shape.parse(new Foo())).toBeInstanceOf(Foo);
    expect(shape.strip().parse(new Foo())).toBeInstanceOf(Foo);
    expect(shape.parse(Object.create({ key1: 'aaa' }))).toEqual({ key1: 'aaa', key2: 111 });
    expect(Object.getPrototypeOf(shape.parse(Object.assign(Object.create(null), { key1: 'aaa' })))).toBeNull();
  });

  test('checks keys that are in a different order', () => {
    const shape = d.object({ key1: d.string(), key2: d.string() });

    expect(shape.exact().parse({ key2: 'aaa', key1: 'bbb' })).toEqual({ key1: 'bbb', key2: 'aaa' });
    expect(shape.exact().try({ key2: 'aaa', key3: 'bbb', key1: 'ccc' }).ok).toBe(false);
    expect(shape.strip().parse({ key2: 'aaa', key3: 'bbb', key1: 'ccc' })).toEqual({ key1: 'ccc', key2: 'aaa' });
  });

  test('checks unknown keys if there are many known keys', () => {
    const shape = d.object(manyShapes);

    expect(shape.exact().parse(manyKeys)).toBe(manyKeys);
    expect(shape.exact().try({ xxx: 111, ...manyKeys }).ok).toBe(false);
    expect(shape.exact().try({ ...manyKeys, xxx: 111 }).ok).toBe(false);
    expect(shape.strip().parse({ ...manyKeys, xxx: 111 })).toEqual(manyKeys);
    expect(shape.partial().exact().parse({ key5: 'aaa', key0: 'bbb' })).toEqual({ key5: 'aaa', key0: 'bbb' });
  });

  test('strips unknown keys if there are absent keys', () => {
    const shape = d.object({ key1: d.string().optional(), key2: d.string().optional() }).strip();

    expect(Object.keys(shape.parse({ key2: 'aaa', key3: 'bbb' }))).toEqual(['key2']);
    expect(Object.keys(d.object({ key1: shape }).parse({ key1: { key2: 'aaa', key3: 'bbb' } }).key1)).toEqual(['key2']);
  });

  test('raises issues of properties that call user callbacks in the order of input keys', () => {
    const cb = (value: any) => value === 'aaa';
    const shape = d.object({ key1: d.any().refine(cb), key2: d.any().refine(cb), key3: d.any().refine(cb) });
    const input = { key3: 111, key2: 222 };

    const issues = [
      [CODE_ANY_REFINE, ['key3']],
      [CODE_ANY_REFINE, ['key2']],
      [CODE_ANY_REFINE, ['key1']],
    ];

    expect(getCodes(shape.exact().try(input))).toEqual(issues);
    expect(getCodes(shape.exact().try(input, { maxIssues: 1 }))).toEqual(issues.slice(0, 1));
  });

  test('stops after the maximum number of issues is reached', () => {
    const cbMock = vi.fn((value: any) => value === 'aaa');
    const shape = d.object({
      key1: d.any().refine(cbMock),
      key2: d.any().refine(cbMock),
      key3: d.any().refine(cbMock),
    });
    const input = { key3: 111, key2: 222, key1: 333 };

    expect(getCodes(shape.try(input, { maxIssues: 2 }))).toEqual([
      [CODE_ANY_REFINE, ['key1']],
      [CODE_ANY_REFINE, ['key2']],
    ]);
    expect(cbMock).toHaveBeenCalledTimes(2);

    // Issues of an exact object are raised in the order of input keys
    expect(getCodes(shape.exact().try(input, { maxIssues: 2 }))).toEqual([
      [CODE_ANY_REFINE, ['key3']],
      [CODE_ANY_REFINE, ['key2']],
    ]);
    expect(cbMock).toHaveBeenCalledTimes(4);
  });

  test('passes the number of issues that can still be raised to property shapes', () => {
    const maxIssuesLog: unknown[] = [];

    const valueShape = d.any().check((_value, _param, options) => {
      maxIssuesLog.push(options.maxIssues);
      return [{ code: 'xxx' }];
    });

    const shape = d.object({ key1: valueShape, key2: valueShape, key3: valueShape, key4: valueShape });

    expect(getCodes(shape.try({}, { maxIssues: 3 }))).toEqual([
      ['xxx', ['key1']],
      ['xxx', ['key2']],
      ['xxx', ['key3']],
    ]);
    expect(maxIssuesLog).toEqual([3, 2, 1]);
  });

  test('applies operations to the changed object', () => {
    const shape = d
      .object({ key1: d.string().trim(), key2: d.string() })
      .refine(value => value.key1 === value.key2)
      .convert(value => value.key1);

    expect(shape.parse({ key1: ' aaa', key2: 'aaa' })).toBe('aaa');
    expect(getCodes(shape.try({ key1: ' aaa', key2: 'bbb' }))).toEqual([[CODE_ANY_REFINE, undefined]]);
  });

  test('applies operations to the stripped object that does not have a required key', () => {
    const cbMock = vi.fn();
    const shape = d
      .object({ key1: d.string().refine(() => true), key2: d.number() })
      .strip()
      .check(cbMock, { tolerance: 'auto' });

    expect(getCodes(shape.try({ key2: 111, key3: 222 }))).toEqual([[CODE_TYPE_STRING, ['key1']]]);
    expect(cbMock).toHaveBeenCalledTimes(1);
    expect(cbMock.mock.calls[0][0]).toStrictEqual({ key2: 111 });
  });

  test('does not set the prototype', () => {
    const shape = d.object(Object.fromEntries([['__proto__', d.string().trim()]]));
    const output = shape.parse(JSON.parse('{"__proto__":" aaa"}'));

    expect(Object.getPrototypeOf(output)).toBe(Object.prototype);
    expect(Object.entries(output)).toEqual([['__proto__', 'aaa']]);
  });
});

describe('collections', () => {
  test('does not call accessors of the prototype when a class instance is cloned', () => {
    const setterMock = vi.fn();

    class Foo {
      key3 = ' aaa ';

      get key1() {
        return ' bbb ';
      }

      set key1(value) {
        setterMock(value);
      }
    }

    const foo = Object.defineProperty(new Foo(), 'key1', { value: ' ccc ', enumerable: true });

    const output1 = d.object({ key1: d.string().trim() }).parse(new Foo());
    const output2 = d.object({ key1: d.string().trim() }).rest(d.string().trim()).parse(new Foo());
    const output3 = d.object({ key2: d.record(d.string().trim()) }).parse({ key2: foo }).key2;

    expect(output1).toBeInstanceOf(Foo);
    expect(Object.entries(output1)).toEqual([
      ['key3', ' aaa '],
      ['key1', 'bbb'],
    ]);

    expect(output2).toBeInstanceOf(Foo);
    expect(Object.entries(output2)).toEqual([
      ['key3', 'aaa'],
      ['key1', 'bbb'],
    ]);

    expect(output3).toBeInstanceOf(Foo);
    expect(Object.entries(output3)).toEqual([
      ['key3', 'aaa'],
      ['key1', 'ccc'],
    ]);

    expect(setterMock).not.toHaveBeenCalled();
  });

  test('clones a class instance only if its properties are stripped or changed', () => {
    class Foo {
      #key1 = 'aaa';

      key2 = 111;

      get key1() {
        return this.#key1;
      }
    }

    const shape = d.object({ key1: d.string(), key2: d.number() }).strip();
    const foo = new Foo();

    expect(shape.parse(foo)).toBe(foo);
    expect(d.object({ key3: shape }).parse({ key3: foo }).key3).toBe(foo);
    expect(Object.entries(shape.parse(Object.assign(new Foo(), { key3: 333 })))).toEqual([
      ['key1', 'aaa'],
      ['key2', 111],
    ]);
  });

  test('sets the changed property even if it is read-only in the prototype', () => {
    class Foo {
      get key1() {
        return ' aaa ';
      }
    }

    expect(d.object({ key1: d.string().trim() }).parse(new Foo()).key1).toBe('aaa');
    expect(d.object({ key1: d.string().trim() }).strip().parse(new Foo()).key1).toBe('aaa');
  });

  test('sets absent properties in the order of shape keys', () => {
    const shape = d.object({
      key1: d.string().optional('aaa'),
      key2: d.number().convert(value => value + 1),
      key3: d.string().optional(),
      key4: d.string().optional('bbb'),
    });

    expect(Object.entries(shape.strip().parse({ key2: 111 }))).toEqual([
      ['key1', 'aaa'],
      ['key2', 112],
      ['key4', 'bbb'],
    ]);
    expect(Object.entries(shape.parse({ key2: 111 }))).toEqual([
      ['key2', 112],
      ['key1', 'aaa'],
      ['key4', 'bbb'],
    ]);
  });

  test('clones nested stripped objects only if they have unknown keys', () => {
    const shape = d.object({ key1: d.string() }).strip();
    const input = { key1: 'aaa' };
    const unknownInput = { key1: 'aaa', key2: 'bbb' };

    const shapes: [d.AnyShape, (value: unknown) => unknown][] = [
      [d.object({ key1: shape }), value => ({ key1: value })],
      [d.object({ key1: d.array(shape) }), value => ({ key1: [value] })],
      [d.object({ key1: d.record(shape) }).strip(), value => ({ key1: { key2: value } })],
      [d.array(shape), value => [value, value]],
      [d.array(d.array(d.record(shape))), value => [[{ key1: value }], [{ key2: value }]]],
      [d.tuple([shape], shape), value => [value, value]],
      [d.set(shape), value => new Set([value])],
      [d.map(d.string(), shape), value => new Map([['aaa', value]])],
      [d.record(shape), value => ({ key1: value })],
      [d.or([d.number(), shape]), value => value],
      [d.or([d.object({ key2: d.number() }).strip(), shape]), value => value],
      [shape.optional().deny(undefined), value => value],
      [shape.catch('ccc'), value => value],
      [shape.plain(), value => value],
      [shape.refine(() => true), value => value],
    ];

    for (let i = 0; i < shapes.length; ++i) {
      const [parentShape, wrap] = shapes[i];
      const parentInput = wrap(input);

      expect(parentShape.parse(parentInput)).toBe(parentInput);
      expect(parentShape.parse(wrap(unknownInput))).toEqual(parentInput);
    }
  });

  test('parses changed items', () => {
    const shape = d.string().trim();

    expect(d.tuple([shape, d.number()], shape).parse([' aaa', 111, 'bbb '])).toEqual(['aaa', 111, 'bbb']);
    expect(d.record(shape, shape).parse({ ' aaa': 'bbb ' })).toEqual({ aaa: 'bbb' });
    expect(d.set(shape).parse(new Set([' aaa', 'bbb']))).toEqual(new Set(['aaa', 'bbb']));
    expect(d.map(shape, shape).parse(new Map([[' aaa', 'bbb ']]))).toEqual(new Map([['aaa', 'bbb']]));
    expect(
      d
        .and([d.object({ key1: shape }).strip(), d.object({ key2: d.string() }).strip()])
        .parse({ key1: ' aaa', key2: 'bbb' })
    ).toEqual({ key1: 'aaa', key2: 'bbb' });
  });

  test('parses keys and values of a map', () => {
    const shape = d.map(d.string(), d.number());
    const input = new Map([
      ['aaa', 111],
      ['bbb', 222],
      ['ccc', 333],
    ]);

    expect(shape.parse(input)).toBe(input);
    expect(shape.parse(new Map())).toEqual(new Map());
    expect(getCodes(shape.try(new Map<unknown, unknown>([...input, [444, 'ddd'], ['eee', 'fff']])))).toEqual([
      [CODE_TYPE_STRING, [444]],
      [CODE_TYPE_NUMBER, [444]],
      [CODE_TYPE_NUMBER, ['eee']],
    ]);
  });

  test('parses nested maps', () => {
    const shape = d.object({ key1: d.map(d.string(), d.map(d.number(), d.array(d.boolean()))) });
    const input = { key1: new Map([['aaa', new Map([[111, [true, false]]])]]) };

    expect(shape.parse(input)).toBe(input);
    expect(getCodes(shape.try({ key1: new Map([['aaa', new Map([[111, [true, 222]]])]]) }))).toEqual([
      [CODE_TYPE_BOOLEAN, ['key1', 'aaa', 111, 1]],
    ]);
    expect(getCodes(shape.try({ key1: new Map([['aaa', new Map([['bbb', []]])]]) }))).toEqual([
      [CODE_TYPE_NUMBER, ['key1', 'aaa', 'bbb']],
    ]);
  });

  test('parses a map that is an instance of a subclass', () => {
    class SortedMap<K, V> extends Map<K, V> {
      *keys(): MapIterator<K> {
        yield* Array.from(super.keys()).sort();
      }

      *values(): MapIterator<V> {
        for (const key of this.keys()) {
          yield this.get(key)!;
        }
      }

      *entries(): MapIterator<[K, V]> {
        for (const key of this.keys()) {
          yield [key, this.get(key)!];
        }
      }

      [Symbol.iterator]() {
        return this.entries();
      }
    }

    const shape = d.map(d.string(), d.number());
    const input = new SortedMap([
      ['bbb', 222],
      ['aaa', 111],
    ]);

    expect(shape.parse(input)).toBe(input);
    expect(getCodes(shape.try(new SortedMap<string, unknown>([...input, ['ccc', 'ddd']])))).toEqual([
      [CODE_TYPE_NUMBER, ['ccc']],
    ]);
  });

  test('raises issues of invalid items', () => {
    const shape = d.string().trim();

    expect(getCodes(d.array(shape).try([111, 'aaa', 222]))).toEqual([
      [CODE_TYPE_STRING, [0]],
      [CODE_TYPE_STRING, [2]],
    ]);
    expect(getCodes(d.array(shape).try([111, 222], { maxIssues: 1 }))).toEqual([[CODE_TYPE_STRING, [0]]]);
    expect(getCodes(d.array(shape).try({ length: 0 }))).toEqual([[CODE_TYPE_ARRAY, undefined]]);
    expect(getCodes(d.tuple([shape]).try([]))).toEqual([['type.tuple', undefined]]);
    expect(getCodes(d.tuple([d.number()]).try([111, 222]))).toEqual([['type.tuple', undefined]]);
    expect(getCodes(d.record(d.enum(['aaa']), d.number()).try({ bbb: 111 }))).toEqual([['type.enum', ['bbb']]]);
    expect(getCodes(d.map(d.string(), d.number()).try(new Map([['aaa', 'bbb']])))).toEqual([
      [CODE_TYPE_NUMBER, ['aaa']],
    ]);
  });

  test('stops after the maximum number of issues is reached', () => {
    const cbMock = vi.fn(() => false);
    const shape = d.any().refine(cbMock);

    expect(getCodes(d.array(shape).try([111, 222, 333], { maxIssues: 2 }))).toEqual([
      [CODE_ANY_REFINE, [0]],
      [CODE_ANY_REFINE, [1]],
    ]);
    expect(cbMock).toHaveBeenCalledTimes(2);

    expect(getCodes(d.set(shape).try(new Set([111, 222, 333]), { maxIssues: 2 }))).toEqual([
      [CODE_ANY_REFINE, [0]],
      [CODE_ANY_REFINE, [1]],
    ]);
    expect(cbMock).toHaveBeenCalledTimes(4);

    expect(getCodes(d.record(shape).try({ aaa: 111, bbb: 222, ccc: 333 }, { maxIssues: 2 }))).toEqual([
      [CODE_ANY_REFINE, ['aaa']],
      [CODE_ANY_REFINE, ['bbb']],
    ]);
    expect(cbMock).toHaveBeenCalledTimes(6);

    expect(getCodes(d.array(d.string()).try([111, 222, 333], { maxIssues: 2 }))).toEqual([
      [CODE_TYPE_STRING, [0]],
      [CODE_TYPE_STRING, [1]],
    ]);
  });

  test('passes the number of issues that can still be raised to element shapes', () => {
    const maxIssuesLog: unknown[] = [];

    const valueShape = d.any().check((_value, _param, options) => {
      maxIssuesLog.push(options.maxIssues);
      return [{ code: 'xxx' }];
    });

    const shape = d.array(d.array(valueShape));

    const input = [
      [111, 222],
      [333, 444],
    ];

    expect(getCodes(shape.try(input, { maxIssues: 3 }))).toEqual([
      ['xxx', [0, 0]],
      ['xxx', [0, 1]],
      ['xxx', [1, 0]],
    ]);
    expect(maxIssuesLog).toEqual([3, 2, 1]);
  });
});

describe('functions', () => {
  test('calls a function with valid arguments', () => {
    const fnMock = vi.fn(function (this: unknown, ...args: unknown[]) {
      return args.length;
    });

    const context = { key1: 'aaa' };
    const fn = d.fn([d.string(), d.number()]).ensure(fnMock);

    expect(fn.length).toBe(0);
    expect(fn.call(context, 'aaa', 111)).toBe(2);
    expect(fnMock).toHaveBeenCalledTimes(1);
    expect(fnMock).toHaveBeenNthCalledWith(1, 'aaa', 111);
    expect(fnMock.mock.contexts[0]).toBe(context);
  });

  test('converts arguments, this and the returned value', () => {
    const fnMock = vi.fn(function (this: unknown, arg1: unknown, arg2: unknown) {
      return [this, arg1, arg2] as never;
    });

    const fn = d
      .fn([d.number().coerce(), d.string().optional('aaa')])
      .this(d.string().coerce())
      .return(d.tuple([d.string(), d.number(), d.string()]).readonly())
      .ensure(fnMock);

    const output = fn.call(222 as never, '111' as never, undefined);

    expect(output).toEqual(['222', 111, 'aaa']);
    expect(Object.isFrozen(output)).toBe(true);
    expect(fnMock).toHaveBeenCalledTimes(1);
  });

  test('raises issues for invalid arguments, this and the returned value', () => {
    const fnMock = vi.fn((arg: number) => String(arg) as never);

    const fn = d.fn([d.number()]).this(d.string()).return(d.number()).ensure(fnMock);

    const getIssues = (cb: () => unknown) => {
      try {
        cb();
      } catch (error) {
        return (error as d.ValidationError).issues.map(issue => [issue.code, issue.path]);
      }
    };

    expect(getIssues(() => fn.call('aaa', 'bbb' as never))).toEqual([[CODE_TYPE_NUMBER, ['arguments', 0]]]);
    expect(getIssues(() => fn.call(111 as never, 222))).toEqual([[CODE_TYPE_STRING, ['this']]]);
    expect(getIssues(() => (fn as Function).call('aaa'))).toEqual([['type.tuple', ['arguments']]]);
    expect(getIssues(() => (fn as Function).call('aaa', 111, 222))).toEqual([['type.tuple', ['arguments']]]);
    expect(fnMock).not.toHaveBeenCalled();

    expect(getIssues(() => fn.call('aaa', 111))).toEqual([[CODE_TYPE_NUMBER, ['return']]]);
    expect(fnMock).toHaveBeenCalledTimes(1);
  });

  test('calls callbacks once', () => {
    const cbMock1 = vi.fn(() => true);
    const cbMock2 = vi.fn(() => true);
    const cbMock3 = vi.fn(() => true);
    const fnMock = vi.fn((arg: number) => arg + 1);

    const fn1 = d.fn([d.number().refine(cbMock1)]).ensure(fnMock);
    const fn2 = d.fn([d.number()]).this(d.any().refine(cbMock2)).return(d.number().refine(cbMock3)).ensure(fnMock);
    const fn3 = d.fn([d.number()]).return(d.number().refine(cbMock3)).ensure(fnMock);

    expect(fn1(111)).toBe(112);
    expect(fn2(222)).toBe(223);
    expect(fn3(333)).toBe(334);

    expect(cbMock1).toHaveBeenCalledTimes(1);
    expect(cbMock2).toHaveBeenCalledTimes(1);
    expect(cbMock3).toHaveBeenCalledTimes(2);
    expect(fnMock).toHaveBeenCalledTimes(3);
  });

  test('parses rest arguments', () => {
    const fn = d.fn(d.array(d.number())).ensure((...args: number[]) => args.length);

    expect(fn()).toBe(0);
    expect(fn(111, 222, 333)).toBe(3);
    expect(() => fn(111, 'aaa' as never)).toThrow(d.ValidationError);
  });

  test('uses parse options', () => {
    const cbMock = vi.fn(() => true);
    const options = { context: 111 };

    d
      .fn([d.number()])
      .return(d.number().refine(cbMock))
      .ensure(
        arg => arg,
        options
      )(222);
    d
      .fn([d.number()])
      .return(d.number().refine(cbMock))
      .strict(options)
      .ensure(arg => arg)(333);

    expect(cbMock).toHaveBeenNthCalledWith(1, 222, undefined, options);
    expect(cbMock).toHaveBeenNthCalledWith(2, 333, undefined, options);
  });

  test('ensures a strict function that is a property or a union option', () => {
    const shape = d.fn([d.string()]).strict();
    const fn = (value: unknown) => value;

    expect(d.object({ key1: shape }).parse({ key1: fn }).key1('aaa')).toBe('aaa');
    expect(() =>
      d
        .object({ key1: shape })
        .parse({ key1: fn })
        .key1(111 as any)
    ).toThrow(d.ValidationError);
    expect(() => (d.or([d.number(), shape]).parse(fn) as Function)(111)).toThrow(d.ValidationError);
    expect(d.or([d.number(), d.fn([d.string()])]).parse(fn)).toBe(fn);
  });

  test('does not ensure an async function', () => {
    expect(() => d.fn([d.number().refineAsync(() => Promise.resolve(true))]).ensure(() => undefined)).toThrow(
      new Error(ERROR_ASYNC_SIGNATURE)
    );
  });
});

describe('unions', () => {
  test('applies only options that match the input type', () => {
    expect(d.or([d.object({}), d.date()]).try(new Date(NaN)).ok).toBe(false);
    expect(d.or([d.record(d.any()), d.set(d.string())]).try(new Set([111])).ok).toBe(false);
    expect(d.or([d.instanceOf(Object), d.array(d.string())]).try([111]).ok).toBe(true);
    expect(d.or([d.instanceOf(Object), d.string()]).parse({ key1: 111 })).toEqual({ key1: 111 });
    expect(d.or([d.string().catch('aaa'), d.number()]).parse(111)).toBe(111);
    expect(d.or([d.string().catch('aaa').optional(), d.number()]).parse(111)).toBe(111);
    expect(d.or([d.object({ key1: d.string() }).catch('aaa'), d.number()]).parse({ key1: 111 })).toBe('aaa');
    expect(d.or([d.object({ key1: d.string() }).catch('aaa'), d.number()]).try(undefined).ok).toBe(false);
    expect(d.or([d.object({ key1: d.string() }).nullable(), d.number()]).parse(null)).toBeNull();
    expect(d.or([d.never(), d.promise(), d.number()]).parse(111)).toBe(111);
  });

  test('applies options that replace, deny or pipe the input', () => {
    const shape = d.or([d.string().nullable(111), d.boolean().deny(false), d.number().to(d.number().min(5))]);

    expect(shape.parse(null)).toBe(111);
    expect(shape.parse('aaa')).toBe('aaa');
    expect(shape.parse(true)).toBe(true);
    expect(shape.parse(222)).toBe(222);
    expect(getCodes(shape.try(false))).toEqual([['any.deny', undefined]]);
    expect(getCodes(shape.try(1))).toEqual([['number.gte', undefined]]);
    expect(getCodes(shape.try(undefined))).toEqual([[CODE_TYPE_UNION, undefined]]);
  });

  test('picks an object option by the discriminator', () => {
    const values = ['aaa', 'bbb', NaN, null, undefined, 111, -0, true, Symbol(), {}, 'ccc', 'ddd', 'eee', 'fff', 222];
    const shape = new d.UnionShape(values.map(value => d.object({ type: d.const(value), key1: d.const(value) })));

    for (let i = 0; i < values.length; ++i) {
      const input = { type: values[i], key1: values[i] };

      expect(shape.parse(input)).toBe(input);
      expect(shape.parseOrDefault(input)).toBe(input);
      expect(getCodes(shape.try({ type: values[i], key1: 'xxx' }))).toEqual([[CODE_TYPE_CONST, ['key1']]]);
    }

    expect(getCodes(shape.try({ type: 'xxx', key1: 'xxx' }))).toEqual([[CODE_TYPE_UNION, undefined]]);
    expect(getCodes(shape.try(null))).toEqual([[CODE_TYPE_UNION, undefined]]);
    expect(getCodes(shape.try('aaa'))).toEqual([[CODE_TYPE_UNION, undefined]]);
  });

  test('picks an object option by the discriminator if other options do not accept objects', () => {
    const shape = d.or([
      d.object({ type: d.const('aaa'), key1: d.string() }),
      d.null(),
      d.object({ type: d.enum(['bbb', 'ccc']), key1: d.number().optional(111) }),
      d.date(),
    ]);

    expect(shape.parse(null)).toBeNull();
    expect(shape.parse({ type: 'aaa', key1: 'xxx' })).toEqual({ type: 'aaa', key1: 'xxx' });
    expect(shape.parse({ type: 'ccc' })).toEqual({ type: 'ccc', key1: 111 });
    expect(getCodes(shape.try({ type: 'aaa', key1: 222 }))).toEqual([[CODE_TYPE_STRING, ['key1']]]);
    expect(getCodes(shape.try({ type: 'ddd' }))).toEqual([[CODE_TYPE_UNION, undefined]]);

    // A date isn't changed by the object option
    const date = Object.assign(new Date(333), { type: 'ccc' });

    expect(shape.parse(date)).toBe(date);
  });

  test('looks up options of a discriminated union by the discriminator that has a fallback', () => {
    const shape = d.or([
      d.object({ type: d.const('aaa').catch('ccc'), key1: d.string() }),
      d.object({ type: d.const('bbb'), key1: d.string() }),
    ]);

    expect(shape.parse({ type: 'aaa', key1: 'xxx' })).toEqual({ type: 'aaa', key1: 'xxx' });
    expect(shape.parse({ type: 'bbb', key1: 'xxx' })).toEqual({ type: 'bbb', key1: 'xxx' });
    expect(d.array(shape).parse([{ type: 'bbb', key1: 'xxx' }])).toEqual([{ type: 'bbb', key1: 'xxx' }]);
    expect(getCodes(shape.try({ type: 'ddd', key1: 'xxx' }))).toEqual([[CODE_TYPE_UNION, undefined]]);
  });

  test('applies options that coerce the input', () => {
    const shape = d.or([d.number().coerce(), d.string(), d.enum({ AAA: 'xxx' }).coerce()]);

    expect(shape.parse('111')).toBe(111);
    expect(shape.parse('aaa')).toBe('aaa');
    expect(d.or([d.number(), d.enum({ AAA: 'xxx' }).coerce()]).parse('AAA')).toBe('xxx');
    expect(d.or([d.string(), d.array(d.number()).coerce()]).parse(111)).toEqual([111]);
  });

  test('changes the input with the matching option', () => {
    const cbMock = vi.fn(value => value.length);
    const shape = d.or([
      d.object({ type: d.const('aaa'), key1: d.string().convert(cbMock) }),
      d.object({ type: d.const('bbb'), key1: d.number().optional(111) }),
    ]);

    expect(shape.parse({ type: 'aaa', key1: 'xxx' })).toEqual({ type: 'aaa', key1: 3 });
    expect(shape.parse({ type: 'bbb' })).toEqual({ type: 'bbb', key1: 111 });
    expect(getCodes(shape.try({ type: 'aaa', key1: 222 }))).toEqual([[CODE_TYPE_STRING, ['key1']]]);
    expect(getCodes(shape.try({ type: 'ccc' }))).toEqual([[CODE_TYPE_UNION, undefined]]);
    expect(cbMock).toHaveBeenCalledTimes(1);
  });

  test('applies options one by one if several of them match the input type', () => {
    const cbMock = vi.fn(value => value + 'x');
    const shape = d.or([d.string().max(2), d.string().alter(cbMock).max(4), d.const('ccccc')]);

    expect(shape.parse('aa')).toBe('aa');
    expect(cbMock).not.toHaveBeenCalled();

    expect(shape.parse('bbb')).toBe('bbbx');
    expect(cbMock).toHaveBeenCalledTimes(1);

    expect(shape.parse('ccccc')).toBe('ccccc');
    expect(getCodes(shape.try('ddddd'))).toEqual([[CODE_TYPE_UNION, undefined]]);
  });

  test('each option raises the maximum number of issues at most', () => {
    const shape = d.or([
      d
        .string()
        .check(() => [{ code: 'aaa' }])
        .check(() => [{ code: 'bbb' }])
        .check(() => [{ code: 'ccc' }]),
      d.string().check(() => [{ code: 'ddd' }]),
    ]);

    const result = shape.try('xxx', { maxIssues: 2 }) as d.Err;

    expect(getCodes(result)).toEqual([[CODE_TYPE_UNION, undefined]]);
    expect(result.issues[0].param.issueGroups).toEqual([[{ code: 'aaa' }, { code: 'bbb' }], [{ code: 'ddd' }]]);
  });

  test('applies operations of the union', () => {
    const shape = d.or([d.string().trim(), d.number()]).refine(value => value !== 'aaa');

    expect(shape.parse(' bbb')).toBe('bbb');
    expect(getCodes(shape.try(' aaa'))).toEqual([[CODE_ANY_REFINE, undefined]]);
  });

  test('applies each option to the input', () => {
    const shape = d.or([d.tuple([d.any().replace(111, 222), d.string()]), d.tuple([d.any(), d.number()])]);

    expect(shape.parse([111, 'aaa'])).toEqual([222, 'aaa']);
    expect(shape.parse([111, 333])).toEqual([111, 333]);
  });

  test('prefers the first option even if it changes the input', () => {
    const shape = d.object({ key1: d.object({ key2: d.number().optional(111) }) });

    expect(d.or([shape, d.any()]).parse({ key1: {} })).toEqual({ key1: { key2: 111 } });
    expect(d.or([d.number().coerce(), d.string()]).parse('111')).toBe(111);
    expect(d.or([d.or([d.number().coerce(), d.boolean()]), d.string()]).parse('111')).toBe(111);
  });

  test('parses nested unions', () => {
    const shape = d.object({ key1: d.or([d.string().convert(value => parseInt(value, 10)), d.array(d.const('aaa'))]) });

    expect(shape.parse({ key1: '222' })).toEqual({ key1: 222 });
    expect(shape.parse({ key1: ['aaa', 'aaa'] })).toEqual({ key1: ['aaa', 'aaa'] });
    expect(getCodes(shape.try({ key1: ['aaa', 'bbb'] }))).toEqual([[CODE_TYPE_CONST, ['key1', 1]]]);
    expect(getCodes(d.array(d.or([d.const(111), d.const(222)])).try([222, 333]))).toEqual([[CODE_TYPE_UNION, [1]]]);
    expect(getCodes(d.array(d.const(111)).try([222]))).toEqual([[CODE_TYPE_CONST, [0]]]);
  });
});
