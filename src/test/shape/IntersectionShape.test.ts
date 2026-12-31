import { describe, expect, test } from 'vitest';
import {
  CODE_TYPE_BOOLEAN,
  CODE_TYPE_INTERSECTION,
  CODE_TYPE_NUMBER,
  MESSAGE_TYPE_BOOLEAN,
  MESSAGE_TYPE_INTERSECTION,
  MESSAGE_TYPE_NUMBER,
} from '../../main/constants.ts';
import type { AnyShape } from '../../main/index.ts';
import {
  ArrayShape,
  BooleanShape,
  EnumShape,
  IntersectionShape,
  NEVER,
  NeverShape,
  NumberShape,
  ObjectShape,
  Shape,
  StringShape,
  UnionShape,
} from '../../main/index.ts';
import { mergeValues } from '../../main/shape/IntersectionShape.ts';
import { Type } from '../../main/Type.ts';
import { AsyncMockShape, MockShape } from './mocks.ts';

describe('IntersectionShape', () => {
  test('returns the input as is if it matches all intersected shapes', () => {
    const input = { key1: 'aaa', key2: 111 };

    const shape = new IntersectionShape([
      new ObjectShape({ key1: new StringShape() }, null),
      new ObjectShape({ key2: new NumberShape() }, null),
    ]);

    expect(shape.parse(input)).toBe(input);
  });

  test('returns the intersection of converted shapes', () => {
    const input = { key1: 'aaa', key2: 111 };

    const shape = new IntersectionShape([
      new ObjectShape({ key1: new StringShape().convert(() => 'xxx') }, null).strip(),
      new ObjectShape({ key2: new NumberShape().convert(() => 'yyy') }, null).strip(),
    ]);

    expect(shape.parse(input)).toEqual({ key1: 'xxx', key2: 'yyy' });
  });

  test('can be used in conjunction with union shape', () => {
    const shape = new IntersectionShape([new UnionShape([new StringShape(), new NumberShape()]), new NumberShape()]);

    expect(shape.parse(111)).toBe(111);
  });

  test('NaN values are equal', () => {
    const shape = new IntersectionShape([new Shape(), new Shape()]);

    expect(shape.parse(NaN)).toBe(NaN);
  });

  test('raises an issue if an input does not conform one of shapes when maxIssues is 1', () => {
    const shape = new IntersectionShape([new NumberShape(), new NumberShape()]);

    expect(shape.try('aaa', { maxIssues: 1 })).toEqual({
      ok: false,
      issues: [{ code: CODE_TYPE_NUMBER, input: 'aaa', message: MESSAGE_TYPE_NUMBER }],
    });
  });

  test('raises multiple issues if an input does not conform several shapes', () => {
    const shape = new IntersectionShape([new NumberShape(), new BooleanShape()]);

    expect(shape.try('aaa')).toEqual({
      ok: false,
      issues: [
        { code: CODE_TYPE_NUMBER, input: 'aaa', message: MESSAGE_TYPE_NUMBER },
        { code: CODE_TYPE_BOOLEAN, input: 'aaa', message: MESSAGE_TYPE_BOOLEAN },
      ],
    });
  });

  test('stops after the maximum number of issues is reached', () => {
    const shape3 = new MockShape();

    const shape = new IntersectionShape([new NumberShape(), new BooleanShape(), shape3]);

    expect(shape.try('aaa', { maxIssues: 2 })).toEqual({
      ok: false,
      issues: [
        { code: CODE_TYPE_NUMBER, input: 'aaa', message: MESSAGE_TYPE_NUMBER },
        { code: CODE_TYPE_BOOLEAN, input: 'aaa', message: MESSAGE_TYPE_BOOLEAN },
      ],
    });

    expect(shape3._apply).not.toHaveBeenCalled();
  });

  test('passes the number of issues that can still be raised to intersected shapes', () => {
    const maxIssuesLog: unknown[] = [];

    const shape = new Shape().check((_value, _param, options) => {
      maxIssuesLog.push(options.maxIssues);
      return [{ code: 'xxx' }];
    });

    new IntersectionShape([shape, shape, shape, shape]).try('aaa', { maxIssues: 3 });

    expect(maxIssuesLog).toEqual([3, 2, 1]);
  });

  test('raises an issue if outputs cannot be intersected', () => {
    const shape = new IntersectionShape([new StringShape(), new StringShape().convert(parseFloat)]);

    expect(shape.try('111.222')).toEqual({
      ok: false,
      issues: [{ code: CODE_TYPE_INTERSECTION, input: '111.222', message: MESSAGE_TYPE_INTERSECTION }],
    });
  });

  test('raises an issue if child outputs cannot be intersected', () => {
    const shape = new IntersectionShape([
      new ArrayShape([], new StringShape()),
      new ArrayShape([], new StringShape().convert(parseFloat)),
    ]);

    expect(shape.try(['111.222'])).toEqual({
      ok: false,
      issues: [{ code: CODE_TYPE_INTERSECTION, input: ['111.222'], message: MESSAGE_TYPE_INTERSECTION }],
    });
  });

  test('preserves the prototype of a class instance that is changed by several shapes', () => {
    class TestClass {
      key1 = 111;
      key2 = 222;
      key3 = 333;
    }

    const shape = new IntersectionShape([
      new ObjectShape({ key1: new NumberShape() }, null).strip(),
      new ObjectShape({ key2: new NumberShape() }, null).strip(),
    ]);

    const output = shape.parse(new TestClass());

    expect(output).toBeInstanceOf(TestClass);
    expect(output).toEqual({ key1: 111, key2: 222 });
  });

  test('empty intersections produce no issues', () => {
    const shape = new IntersectionShape([]);

    expect(shape.try('aaa')).toEqual({ ok: true, value: 'aaa' });
  });

  test('applies operations', () => {
    const shape1 = new Shape();
    const shape2 = new Shape();

    const shape = new IntersectionShape([shape1, shape2]).check(() => [{ code: 'xxx' }]);

    expect(shape.try({})).toEqual({
      ok: false,
      issues: [{ code: 'xxx' }],
    });
  });

  test('does not apply operations if an intersected shape raises an issue', () => {
    const shape1 = new Shape();
    const shape2 = new Shape().check(() => [{ code: 'xxx' }]);

    const shape = new IntersectionShape([shape1, shape2]).check(() => [{ code: 'yyy' }]);

    expect(shape.try({}, { maxIssues: 1 })).toEqual({
      ok: false,
      issues: [{ code: 'xxx' }],
    });
  });

  describe('at', () => {
    test('returns an intersection of child shapes at key', () => {
      const valueShape1 = new Shape();
      const valueShape2 = new Shape();
      const restShape = new Shape();

      const shape1 = new ObjectShape({ 1: valueShape1, key1: valueShape2 }, null);
      const shape2 = new ArrayShape([], restShape);

      const shape = new IntersectionShape([shape1, shape2]).at(1) as IntersectionShape<AnyShape[]>;

      expect(shape instanceof IntersectionShape).toBe(true);
      expect(shape.shapes.length).toBe(2);
      expect(shape.shapes[0]).toBe(valueShape1);
      expect(shape.shapes[1]).toBe(restShape);
    });

    test('returns null if key does not exist in any of children', () => {
      expect(new IntersectionShape([new Shape(), new Shape()]).at('aaa')).toBeNull();
    });
  });

  describe('deepPartial', () => {
    test('parses intersected deep partial objects', () => {
      const shape = new IntersectionShape([
        new ObjectShape({ key1: new StringShape() }, null),
        new ObjectShape({ key2: new StringShape() }, null),
      ]).deepPartial();

      expect(shape.parse({})).toEqual({});
      expect(shape.parse({ key1: undefined })).toEqual({ key1: undefined });
      expect(shape.parse({ key2: 'aaa' })).toEqual({ key2: 'aaa' });
      expect(shape.parse({ key1: 'aaa', key2: undefined })).toEqual({ key1: 'aaa', key2: undefined });
    });

    test('does not make shapes optional', () => {
      const shape = new IntersectionShape([new NumberShape()]).deepPartial();

      expect(shape.parse(111)).toBe(111);
      expect(shape.try(undefined)).toEqual({
        ok: false,
        issues: [{ code: CODE_TYPE_NUMBER, message: MESSAGE_TYPE_NUMBER }],
      });
    });
  });

  describe('inputs', () => {
    test('empty if there are no common values', () => {
      const shape = new IntersectionShape([new EnumShape(['aaa', 'bbb']), new EnumShape([111, 222])]);

      expect(shape.inputs).toEqual([]);
    });

    test('empty if contains a NeverShape', () => {
      const shape = new IntersectionShape([new StringShape(), new NeverShape()]);

      expect(shape.inputs).toEqual([]);
    });

    test('the array of common values', () => {
      const shape = new IntersectionShape([new EnumShape(['aaa', 111]), new EnumShape([222, 'aaa'])]);

      expect(shape.inputs).toEqual(['aaa']);
    });

    test('slices values from the compatible continuous range', () => {
      expect(new IntersectionShape([new NumberShape(), new EnumShape([111, 222])]).inputs).toEqual([111, 222]);
    });

    test('empty if types are incompatible', () => {
      expect(new IntersectionShape([new StringShape(), new EnumShape([111, 222])]).inputs).toEqual([]);
    });

    test('complex composites', () => {
      expect(new IntersectionShape([new StringShape(), new EnumShape(['aaa', 111])]).inputs).toEqual(['aaa']);
    });

    test('unknown is erased', () => {
      expect(new IntersectionShape([new StringShape(), new Shape()]).inputs).toEqual([Type.STRING]);
      expect(new IntersectionShape([new NeverShape(), new Shape()]).inputs).toEqual([]);
    });

    test('returns inputs of a single shape', () => {
      expect(new IntersectionShape([new StringShape()]).inputs).toEqual([Type.STRING]);
    });
  });

  describe('async', () => {
    test('returns the input as is if it matches all intersected shapes', async () => {
      const input = { key1: 'aaa', key2: 111 };

      const shape = new IntersectionShape([
        new ObjectShape({ key1: new StringShape() }, null).convertAsync(value => Promise.resolve(value)),
        new ObjectShape({ key2: new NumberShape().convertAsync(value => Promise.resolve(value)) }, null),
      ]);

      await expect(shape.parseAsync(input)).resolves.toBe(input);
    });

    test('raises an issue if child outputs cannot be intersected', async () => {
      const shape = new IntersectionShape([
        new ArrayShape([], new StringShape()),
        new ArrayShape([], new StringShape().convertAsync(value => Promise.resolve(value)).convert(parseFloat)),
      ]);

      await expect(shape.tryAsync(['111.222'])).resolves.toEqual({
        ok: false,
        issues: [{ code: CODE_TYPE_INTERSECTION, input: ['111.222'], message: MESSAGE_TYPE_INTERSECTION }],
      });
    });

    test('stops after the maximum number of issues is reached', async () => {
      const shape1 = new AsyncMockShape().check(() => [{ code: 'xxx' }]);
      const shape2 = new AsyncMockShape().check(() => [{ code: 'yyy' }]);
      const shape3 = new AsyncMockShape();

      const shape = new IntersectionShape([shape1, shape2, shape3]);

      await expect(shape.tryAsync('aaa', { maxIssues: 2 })).resolves.toEqual({
        ok: false,
        issues: [{ code: 'xxx' }, { code: 'yyy' }],
      });

      expect(shape3._applyAsync).not.toHaveBeenCalled();
    });

    test('passes the number of issues that can still be raised to intersected shapes', async () => {
      const maxIssuesLog: unknown[] = [];

      const shape = new AsyncMockShape().check((_value, _param, options) => {
        maxIssuesLog.push(options.maxIssues);
        return [{ code: 'xxx' }];
      });

      await new IntersectionShape([shape, shape, shape, shape]).tryAsync('aaa', { maxIssues: 3 });

      expect(maxIssuesLog).toEqual([3, 2, 1]);
    });

    test('does not swallow errors', async () => {
      const shape = new IntersectionShape([
        new AsyncMockShape(),
        new AsyncMockShape().check(() => {
          throw new Error('expected');
        }),
      ]);

      await expect(shape.tryAsync([111, 111])).rejects.toEqual(new Error('expected'));
    });

    test('merges equal converted outputs', async () => {
      const shape = new IntersectionShape([
        new NumberShape().coerce().refineAsync(() => Promise.resolve(true)),
        new NumberShape().coerce(),
      ]);

      await expect(shape.parseAsync('111')).resolves.toBe(111);
    });
  });

  test('merges equal converted outputs', () => {
    const shape = new IntersectionShape([new NumberShape().coerce(), new NumberShape().coerce()]);

    expect(shape.parse('111')).toBe(111);
  });
});

describe('mergeValues', () => {
  describe('primitive', () => {
    test('returns value if primitives are equal', () => {
      expect(mergeValues(111, 111)).toBe(111);
      expect(mergeValues('aaa', 'aaa')).toBe('aaa');
    });

    test('returns NEVER if primitive values are not equal', () => {
      expect(mergeValues(111, 222)).toBe(NEVER);
    });

    test('returns NEVER if a value is NEVER', () => {
      expect(mergeValues(NEVER, { aaa: 111 })).toBe(NEVER);
      expect(mergeValues({ aaa: 111 }, NEVER)).toBe(NEVER);
    });
  });

  describe('Date', () => {
    test('returns the left date if dates have the same time', () => {
      const value = new Date(111);

      expect(mergeValues(value, new Date(111))).toBe(value);
    });

    test('returns NEVER if dates do not have the same time', () => {
      expect(mergeValues(new Date(111), new Date(222))).toBe(NEVER);
    });

    test('returns NEVER if objects have the prototype of a date, but they are not dates', () => {
      expect(mergeValues(Object.create(Date.prototype), Object.create(Date.prototype))).toBe(NEVER);
      expect(mergeValues(new Date(111), Object.create(Date.prototype))).toBe(NEVER);
    });
  });

  describe('Object', () => {
    test('merges objects', () => {
      expect(mergeValues({ aaa: 111 }, { aaa: 111, bbb: 222 })).toEqual({ aaa: 111, bbb: 222 });
      expect(mergeValues({ aaa: 111 }, { bbb: 222, ccc: 333 })).toEqual({ aaa: 111, bbb: 222, ccc: 333 });
    });

    test('returns NEVER if objects have different values for the same key', () => {
      expect(mergeValues({ aaa: 111 }, { aaa: 222 })).toEqual(NEVER);
    });

    test('merges different properties of nested objects', () => {
      expect(mergeValues({ key1: { key2: 111 } }, { key1: { key3: 222 } })).toEqual({ key1: { key2: 111, key3: 222 } });
    });

    test('returns NEVER if nested objects cannot be merged', () => {
      expect(mergeValues({ key1: { key2: 111 } }, { key1: { key2: 222 } })).toBe(NEVER);
    });

    test('merges keys that are the same as names of Object.prototype members', () => {
      expect(mergeValues({ key1: 111 }, { toString: 222 })).toEqual({ key1: 111, toString: 222 });
      expect(Object.keys(mergeValues({ key1: 111 }, JSON.parse('{"__proto__":222}')))).toEqual(['key1', '__proto__']);
    });

    test('merges objects that have the constructor key', () => {
      expect(mergeValues({ constructor: 111 }, { aaa: 222 })).toEqual({ constructor: 111, aaa: 222 });
      expect(mergeValues({ aaa: 222 }, { constructor: 111 })).toEqual({ aaa: 222, constructor: 111 });
    });

    test('merges an object that does not have a prototype', () => {
      const value = Object.assign(Object.create(null), { aaa: 111 });
      const output = mergeValues(value, { bbb: 222 });

      expect(output).toEqual({ aaa: 111, bbb: 222 });
      expect(Object.getPrototypeOf(output)).toBeNull();
      expect(mergeValues({ bbb: 222 }, value)).toEqual({ aaa: 111, bbb: 222 });
    });

    test('merges instances of the same class', () => {
      class TestClass {}

      const output = mergeValues(
        Object.assign(new TestClass(), { aaa: 111 }),
        Object.assign(new TestClass(), { bbb: 222 })
      );

      expect(output).toBeInstanceOf(TestClass);
      expect(output).toEqual({ aaa: 111, bbb: 222 });
    });

    test('returns NEVER if instances of the same class cannot be merged', () => {
      class TestClass {}

      const value1 = Object.assign(new TestClass(), { aaa: 111 });
      const value2 = Object.assign(new TestClass(), { aaa: 222 });

      expect(mergeValues(value1, value2)).toBe(NEVER);
    });

    test('returns NEVER if objects are instances of different classes', () => {
      class TestClass1 {}
      class TestClass2 {}

      expect(mergeValues(new TestClass1(), new TestClass2())).toBe(NEVER);
      expect(mergeValues(new TestClass1(), {})).toBe(NEVER);
      expect(mergeValues({}, new TestClass1())).toBe(NEVER);
    });

    test('returns NEVER if objects have an internal state', () => {
      expect(mergeValues(/aaa/, /aaa/)).toBe(NEVER);
      expect(mergeValues(new Error('aaa'), new Error('aaa'))).toBe(NEVER);
      expect(mergeValues(new URL('https://aaa.bbb'), new URL('https://aaa.bbb'))).toBe(NEVER);
    });
  });

  describe('Array', () => {
    test('merges equal arrays', () => {
      expect(mergeValues([111], [111])).toEqual([111]);
    });

    test('merges nested objects', () => {
      expect(mergeValues([{ aaa: 111 }], [{ bbb: 222 }])).toEqual([{ aaa: 111, bbb: 222 }]);
    });

    test('returns NEVER if arrays have different length', () => {
      expect(mergeValues([111], [111, 222])).toEqual(NEVER);
      expect(mergeValues([111], [])).toEqual(NEVER);
    });

    test('returns NEVER if arrays have different elements in same positions', () => {
      expect(mergeValues([111], [222])).toEqual(NEVER);
    });
  });
});
