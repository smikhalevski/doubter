import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
  CODE_ANY_DENY,
  CODE_OBJECT_EXACT,
  CODE_TYPE_ENUM,
  CODE_TYPE_OBJECT,
  CODE_TYPE_STRING,
  MESSAGE_TYPE_OBJECT,
  MESSAGE_TYPE_STRING,
} from '../../main/constants.ts';
import type { Err, Ok } from '../../main/core.ts';
import { NumberShape, ObjectShape, Shape, StringShape } from '../../main/core.ts';
import { resetNonce } from '../../main/internal/shapes.ts';
import { Type } from '../../main/Type.ts';
import { AsyncMockShape, MockShape } from './mocks.ts';

describe('ObjectShape', () => {
  beforeEach(() => {
    resetNonce();
  });

  test('creates an ObjectShape', () => {
    const propShapes = { key1: new Shape() };
    const restShape = new Shape();

    const shape = new ObjectShape(propShapes, restShape);

    expect(shape.keysMode).toBe('preserved');
    expect(shape.keys).toEqual(['key1']);
    expect(shape.restShape).toBe(restShape);
    expect(shape.propShapes).toBe(propShapes);
    expect(shape.isAsync).toBe(false);
    expect(shape.inputs).toEqual([Type.OBJECT]);
  });

  test('raises an issue for a non-object input value', () => {
    const restShape = new Shape();

    const shape = new ObjectShape({}, restShape);

    expect(shape.try('')).toEqual({
      ok: false,
      issues: [{ code: CODE_TYPE_OBJECT, input: '', message: MESSAGE_TYPE_OBJECT }],
    });
  });

  test('preserves null prototype', () => {
    const shape = new ObjectShape({}, null).strip();
    const input = Object.create(null);

    input.key1 = 'value1';

    expect(shape.parse(input)).not.toBe(input);
    expect(Object.getPrototypeOf(shape.parse(input))).toBe(null);
  });

  describe('rest', () => {
    test('adds rest signature', () => {
      const restShape = new Shape();

      const shape1 = new ObjectShape({}, null).check(() => null);
      const shape2 = shape1.rest(restShape);

      expect(shape1.operations.length).toBe(1);
      expect(shape1.restShape).toBeNull();
      expect(shape1.keysMode).toBe('preserved');

      expect(shape2).not.toBe(shape1);
      expect(shape2.operations.length).toBe(1);
      expect(shape2.restShape).toBe(restShape);
      expect(shape2.keysMode).toBe('preserved');
    });
  });

  describe('exact', () => {
    test('sets exact keys mode', () => {
      const shape1 = new ObjectShape({}, null).check(() => null);
      const shape2 = shape1.exact();

      expect(shape2).not.toBe(shape1);
      expect(shape2.operations.length).toBe(1);
      expect(shape2.keysMode).toBe('exact');
    });

    test('derived shapes preserve the exact mode and its options', () => {
      const shape = new ObjectShape({ key1: new Shape() }, null).exact('aaa');

      for (const derivedShape of [
        shape.extend({ key2: new Shape() }),
        shape.extendCompatible({ key2: new Shape() }),
        shape.pick(['key1']),
        shape.omit(['key1']),
        shape.partial(),
        shape.deepPartial(),
        shape.required(),
      ]) {
        const result = derivedShape.try({ key1: 'aaa', xxx: 'bbb' }) as Err;

        expect(result.issues[0].code).toBe(CODE_OBJECT_EXACT);
        expect(result.issues[0].message).toBe('aaa');
      }
    });
  });

  describe('strip', () => {
    test('sets stripped keys mode', () => {
      const shape1 = new ObjectShape({}, null).check(() => null);
      const shape2 = shape1.strip();

      expect(shape2).not.toBe(shape1);
      expect(shape2.operations.length).toBe(1);
      expect(shape2.keysMode).toBe('stripped');
    });
  });

  describe('preserve', () => {
    test('sets preserved keys mode', () => {
      const shape1 = new ObjectShape({}, null).strip().check(() => null);
      const shape2 = shape1.preserve();

      expect(shape1.operations.length).toBe(1);
      expect(shape1.restShape).toBeNull();
      expect(shape1.keysMode).toBe('stripped');

      expect(shape2).not.toBe(shape1);
      expect(shape2.operations.length).toBe(1);
      expect(shape2.keysMode).toBe('preserved');
    });
  });

  describe('keyShape', () => {
    test('returns an enum of keys', () => {
      const keyShape = new ObjectShape({ key1: new Shape(), key2: new Shape() }, null).keyShape;

      expect(keyShape.try('key1')).toEqual({ ok: true, value: 'key1' });
      expect(keyShape.try('key2')).toEqual({ ok: true, value: 'key2' });
      expect(keyShape.try('xxx')).toEqual({
        ok: false,
        issues: [
          {
            code: CODE_TYPE_ENUM,
            input: 'xxx',
            message: 'Must be equal to one of: "key1", "key2"',
            param: ['key1', 'key2'],
          },
        ],
      });
    });

    test('returns the same shape every time', () => {
      const shape = new ObjectShape({ key1: new Shape(), key2: new Shape() }, null);

      expect(shape.keyShape).toBe(shape.keyShape);
    });
  });

  describe('pick', () => {
    test('picks properties', () => {
      const valueShape1 = new Shape();
      const valueShape2 = new Shape();

      const shape1 = new ObjectShape({ key1: valueShape1, key2: valueShape2 }, null);
      const shape2 = shape1.pick(['key1']);

      expect(shape2).not.toBe(shape1);
      expect(shape2.propShapes).toEqual({ key1: valueShape1 });
    });

    test('picks properties with numeric keys', () => {
      const shape = new ObjectShape({ 111: new Shape(), key1: new Shape() }, null);

      expect(shape.pick([111]).keys).toEqual(['111']);
    });
  });

  describe('omit', () => {
    test('omits properties', () => {
      const valueShape1 = new Shape();
      const valueShape2 = new Shape();

      const shape1 = new ObjectShape({ key1: valueShape1, key2: valueShape2 }, null);
      const shape2 = shape1.omit(['key1']);

      expect(shape2).not.toBe(shape1);
      expect(shape2.propShapes).toEqual({ key2: valueShape2 });
    });

    test('omits properties with numeric keys', () => {
      const shape = new ObjectShape({ 111: new Shape(), key1: new Shape() }, null);

      expect(shape.omit([111]).keys).toEqual(['key1']);
    });
  });

  describe('extend', () => {
    test('extends object with properties', () => {
      const valueShape1 = new Shape();
      const valueShape2 = new Shape();

      const shape1 = new ObjectShape({ key1: valueShape1 }, null).strip().refine(() => true);
      const shape2 = shape1.extend({ key2: valueShape2 });

      expect(shape2).not.toBe(shape1);
      expect(shape2.propShapes).toEqual({ key1: valueShape1, key2: valueShape2 });
      expect(shape2.keys).toEqual(['key1', 'key2']);
      expect(shape2.keysMode).toBe('stripped');
    });

    test('extends object with properties from another object and preserves rest shape', () => {
      const valueShape1 = new Shape();
      const valueShape2 = new Shape();

      const restShape1 = new Shape();
      const restShape2 = new Shape();

      const shape1 = new ObjectShape({ key1: valueShape1 }, restShape1).refine(() => true);
      const shape2 = shape1.extend(new ObjectShape({ key2: valueShape2 }, restShape2));

      expect(shape2).not.toBe(shape1);
      expect(shape2.propShapes).toEqual({ key1: valueShape1, key2: valueShape2 });
      expect(shape2.keys).toEqual(['key1', 'key2']);
      expect(shape2.keysMode).toBe('preserved');
      expect(shape2.restShape).toBe(restShape1);
    });

    test('overwrites extended properties', () => {
      const valueShape1 = new Shape();
      const valueShape2 = new Shape();

      const shape1 = new ObjectShape({ key1: valueShape1 }, null);
      const shape2 = shape1.extend({ key1: valueShape2 });

      expect(shape2).not.toBe(shape1);
      expect(shape2.propShapes).toEqual({ key1: valueShape2 });
      expect(shape2.keys).toEqual(['key1']);
    });

    test('preserves the __proto__ property', () => {
      const propShapes: any = Object.defineProperty({}, '__proto__', { value: new Shape(), enumerable: true });
      const shape = new ObjectShape(propShapes, null);

      expect(shape.extend({ key1: new Shape() }).keys).toEqual(['__proto__', 'key1']);
      expect(shape.pick(['__proto__']).keys).toEqual(['__proto__']);
      expect(shape.partial().keys).toEqual(['__proto__']);
    });
  });

  describe('extendCompatible', () => {
    test('extends object with properties and preserves operations', () => {
      const valueShape1 = new Shape();
      const valueShape2 = new Shape();

      const shape1 = new ObjectShape({ key1: valueShape1 }, null).strip().check(() => [{ code: 'xxx' }]);
      const shape2 = shape1.extendCompatible({ key2: valueShape2 });

      expect(shape2).not.toBe(shape1);
      expect(shape2.propShapes).toEqual({ key1: valueShape1, key2: valueShape2 });
      expect(shape2.keysMode).toBe('stripped');
      expect(shape2.operations).toBe(shape1.operations);
      expect(shape2.try({})).toEqual({ ok: false, issues: [{ code: 'xxx' }] });
    });

    test('extends object with properties from another object and preserves operations of both shapes', () => {
      const restShape1 = new Shape();
      const restShape2 = new Shape();

      const shape1 = new ObjectShape({ key1: new Shape() }, restShape1).check(() => [{ code: 'xxx' }]);
      const shape2 = new ObjectShape({ key2: new Shape() }, restShape2).check(() => [{ code: 'yyy' }]);
      const shape3 = shape1.extendCompatible(shape2);

      expect(shape3.keys).toEqual(['key1', 'key2']);
      expect(shape3.restShape).toBe(restShape1);
      expect(shape3.try({})).toEqual({ ok: false, issues: [{ code: 'xxx' }, { code: 'yyy' }] });

      expect(shape1.operations.length).toBe(1);
      expect(shape2.operations.length).toBe(1);
    });

    test('applies operations to overwritten properties', () => {
      const shape = new ObjectShape({ key1: new StringShape() }, null)
        .check(value => [{ code: 'xxx', param: value.key1 }])
        .extendCompatible({ key1: new NumberShape().convert(String) });

      expect(shape.keys).toEqual(['key1']);
      expect(shape.try({ key1: 111 })).toEqual({ ok: false, issues: [{ code: 'xxx', param: '111' }] });
    });

    test('preserves async operations', async () => {
      const shape = new ObjectShape({ key1: new Shape() }, null)
        .checkAsync(() => Promise.resolve([{ code: 'xxx' }]))
        .extendCompatible({ key2: new Shape() });

      expect(shape.isAsync).toBe(true);

      await expect(shape.tryAsync({})).resolves.toEqual({ ok: false, issues: [{ code: 'xxx' }] });
    });
  });

  describe('partial', () => {
    test('marks all properties optional', () => {
      const valueShape1 = new StringShape();
      const valueShape2 = new StringShape();

      const shape = new ObjectShape({ key1: valueShape1, key2: valueShape2 }, null).partial();
      const input = {};

      expect(shape.try(input, { maxIssues: 1 })).toEqual({ ok: true, value: input });
    });

    test('marks all properties with given keys as optional', () => {
      const valueShape1 = new StringShape();
      const valueShape2 = new StringShape();

      const shape = new ObjectShape({ key1: valueShape1, key2: valueShape2 }, null).partial(['key2']);
      const input = {};

      expect(shape.try(input, { maxIssues: 1 })).toEqual({
        ok: false,
        issues: [{ code: CODE_TYPE_STRING, message: MESSAGE_TYPE_STRING, path: ['key1'] }],
      });
    });

    test('marks properties with numeric keys as optional', () => {
      const shape = new ObjectShape({ 111: new StringShape(), key1: new StringShape() }, null).partial([111]);

      expect(shape.at(111)!.accepts(undefined)).toBe(true);
      expect(shape.at('key1')!.accepts(undefined)).toBe(false);
    });
  });

  describe('required', () => {
    test('marks all properties required', () => {
      const valueShape1 = new StringShape().optional();
      const valueShape2 = new StringShape().optional();

      const shape = new ObjectShape({ key1: valueShape1, key2: valueShape2 }, null).required();
      const input = {};

      expect(shape.try(input)).toEqual({
        ok: false,
        issues: [
          { code: CODE_ANY_DENY, message: 'Must not be equal to undefined', path: ['key1'] },
          { code: CODE_ANY_DENY, message: 'Must not be equal to undefined', path: ['key2'] },
        ],
      });
    });

    test('marks all properties with given keys as required', () => {
      const valueShape1 = new StringShape().optional();
      const valueShape2 = new StringShape().optional();

      const shape = new ObjectShape({ key1: valueShape1, key2: valueShape2 }, null).required(['key1']);
      const input = {};

      expect(shape.try(input, { maxIssues: 1 })).toEqual({
        ok: false,
        issues: [{ code: CODE_ANY_DENY, message: 'Must not be equal to undefined', path: ['key1'] }],
      });
    });

    test('marks properties with numeric keys as required', () => {
      const valueShape = new StringShape().optional();
      const shape = new ObjectShape({ 111: valueShape, key1: valueShape }, null).required([111]);

      expect(shape.at(111)!.accepts(undefined)).toBe(false);
      expect(shape.at('key1')!.accepts(undefined)).toBe(true);
    });
  });

  describe('at', () => {
    test('returns property shape at key', () => {
      const valueShape1 = new Shape();
      const valueShape2 = new Shape();

      const shape = new ObjectShape({ key1: valueShape1, key2: valueShape2 }, null);

      expect(shape.at('key1')).toBe(valueShape1);
      expect(shape.at('key2')).toBe(valueShape2);
      expect(shape.at('xxx')).toBeNull();
    });

    test('returns null if a shape has a property that is named hasOwnProperty', () => {
      expect(new ObjectShape({ hasOwnProperty: new Shape() }, null).at('aaa')).toBeNull();
    });
  });

  describe('deepPartial', () => {
    test('parses deep partial properties', () => {
      const shape = new ObjectShape({ key1: new ObjectShape({ key2: new StringShape() }, null) }, null).deepPartial();

      expect(shape.parse({})).toEqual({});
      expect(shape.parse({ key1: undefined })).toEqual({ key1: undefined });
      expect(shape.parse({ key1: {} })).toEqual({ key1: {} });
      expect(shape.parse({ key1: { key2: undefined } })).toEqual({ key1: { key2: undefined } });
      expect(shape.parse({ key1: { key2: 'aaa' } })).toEqual({ key1: { key2: 'aaa' } });

      expect(shape.try({ key1: { key2: 111 } })).toEqual({
        ok: false,
        issues: [
          {
            code: CODE_TYPE_STRING,
            input: 111,
            message: MESSAGE_TYPE_STRING,
            path: ['key1', 'key2'],
          },
        ],
      });
    });

    test('parses deep partial rest properties', () => {
      const shape = new ObjectShape({}, new ObjectShape({ key2: new StringShape() }, null)).deepPartial();

      expect(shape.parse({})).toEqual({});
      expect(shape.parse({ key1: undefined })).toEqual({ key1: undefined });
      expect(shape.parse({ key1: {} })).toEqual({ key1: {} });
      expect(shape.parse({ key1: { key2: undefined } })).toEqual({ key1: { key2: undefined } });
      expect(shape.parse({ key1: { key2: 'aaa' } })).toEqual({ key1: { key2: 'aaa' } });

      expect(shape.try({ key1: { key2: 111 } })).toEqual({
        ok: false,
        issues: [
          {
            code: CODE_TYPE_STRING,
            input: 111,
            message: MESSAGE_TYPE_STRING,
            path: ['key1', 'key2'],
          },
        ],
      });
    });
  });

  describe('readonly', () => {
    test('', () => {
      const shape = new ObjectShape({}, null).readonly();
      const input = {};

      expect(Object.isFrozen(shape.parse(input))).toBe(true);
      expect(shape.parse(input)).not.toBe(input);
    });
  });

  describe('_applyShapeKeys', () => {
    test('does not call accessors of the prototype when a class instance is cloned', () => {
      const setterMock = vi.fn();

      class MockClass {
        key3 = 333;

        get key1() {
          return 111;
        }

        get key2() {
          return 222;
        }

        set key2(value) {
          setterMock(value);
        }
      }

      const shape = new ObjectShape(
        { key1: new Shape().convert(() => 'aaa'), key2: new Shape().convert(() => 'bbb') },
        null
      );
      const input = new MockClass();
      const output = shape.parse(input);

      expect(output).toBeInstanceOf(MockClass);
      expect(Object.entries(output)).toEqual([
        ['key3', 333],
        ['key1', 'aaa'],
        ['key2', 'bbb'],
      ]);
      expect(input.key1).toBe(111);
      expect(setterMock).not.toHaveBeenCalled();
    });

    test('adds inherited keys to the clone of the input', () => {
      const prototype = { key1: 'aaa', key3: 'ccc' };
      const input = Object.assign(Object.create(prototype), { key2: 'bbb' });

      const shape = new ObjectShape({ key1: new StringShape(), key2: new Shape().convert(() => 111) }, null);

      const output1 = shape.parse(input);
      const output2 = shape.strip().parse(input);

      expect(Object.getPrototypeOf(output1)).toBe(prototype);
      expect({ ...output1 }).toEqual({ key1: 'aaa', key2: 111, key3: 'ccc' });

      expect(Object.getPrototypeOf(output2)).toBe(prototype);
      expect({ ...output2 }).toEqual({ key1: 'aaa', key2: 111 });

      expect({ ...input }).toEqual({ key2: 'bbb' });
    });

    test('checks known keys', () => {
      const valueShape1 = new MockShape();

      const shape = new ObjectShape({ key1: valueShape1 }, null);

      const input = { key1: 'aaa' };

      const result = shape.try(input) as Ok;

      expect(result).toEqual({ ok: true, value: input });
      expect(result.value).toBe(input);
      expect(valueShape1._apply).toHaveBeenCalledTimes(1);
      expect(valueShape1._apply).toHaveBeenNthCalledWith(1, 'aaa', {}, 0);
    });

    test('preserves unknown properties', () => {
      const shape = new ObjectShape({ key1: new Shape().convert(() => 111) }, null);

      expect(shape.parse({ key1: 'aaa', key2: 'bbb' })).toEqual({ key1: 111, key2: 'bbb' });
    });

    test('raises the first issue only when maxIssues is 1', () => {
      const valueShape1 = new Shape().check(() => [{ code: 'xxx' }]);
      const valueShape2 = new Shape().check(() => [{ code: 'yyy' }]);

      const shape = new ObjectShape({ key1: valueShape1, key2: valueShape2 }, null);

      const result = shape.try({}, { maxIssues: 1 }) as Ok;

      expect(result).toEqual({
        ok: false,
        issues: [{ code: 'xxx', path: ['key1'] }],
      });
    });

    test('raises multiple issues', () => {
      const valueShape1 = new Shape().check(() => [{ code: 'xxx' }]);
      const valueShape2 = new Shape().check(() => [{ code: 'yyy' }]);

      const shape = new ObjectShape({ key1: valueShape1, key2: valueShape2 }, null);

      const result = shape.try({}) as Ok;

      expect(result).toEqual({
        ok: false,
        issues: [
          { code: 'xxx', path: ['key1'] },
          { code: 'yyy', path: ['key2'] },
        ],
      });
    });

    test('stops after the maximum number of issues is reached', () => {
      const valueShape1 = new MockShape().check(() => [{ code: 'xxx' }]);
      const valueShape2 = new MockShape().check(() => [{ code: 'yyy' }]);
      const valueShape3 = new MockShape().check(() => [{ code: 'zzz' }]);

      const shape = new ObjectShape({ key1: valueShape1, key2: valueShape2, key3: valueShape3 }, null);

      expect(shape.try({}, { maxIssues: 2 })).toEqual({
        ok: false,
        issues: [
          { code: 'xxx', path: ['key1'] },
          { code: 'yyy', path: ['key2'] },
        ],
      });

      expect(valueShape3._apply).not.toHaveBeenCalled();
    });

    test('passes the number of issues that can still be raised to property shapes', () => {
      const maxIssuesLog: unknown[] = [];

      const valueShape = new Shape().check((_value, _param, options) => {
        maxIssuesLog.push(options.maxIssues);
        return [{ code: 'xxx' }];
      });

      const shape = new ObjectShape({ key1: valueShape, key2: valueShape, key3: valueShape, key4: valueShape }, null);

      shape.try({}, { maxIssues: 3 });

      expect(maxIssuesLog).toEqual([3, 2, 1]);
    });

    test('clones the object if a property value is changed', () => {
      const valueShape1 = new Shape();
      const valueShape2 = new Shape().convert(() => 111);

      const shape = new ObjectShape({ key1: valueShape1, key2: valueShape2 }, null);

      const input = { key1: 'aaa', key2: 'bbb' };

      const result = shape.try(input) as Ok;

      expect(result).toEqual({ ok: true, value: { key1: 'aaa', key2: 111 } });
      expect(result.value).not.toBe(input);
    });

    test('safely assigns __proto__', () => {
      const valueShape1 = new Shape().convert(() => 111);

      const propShapes = Object.defineProperty({}, '__proto__', { value: valueShape1, enumerable: true });

      const shape = new ObjectShape(propShapes, null);

      const input = {};

      const result = shape.try(input) as Ok<object>;

      expect(result).toEqual({
        ok: true,
        value: Object.defineProperty({}, '__proto__', { value: 111, enumerable: true }),
      });

      expect(result.value).not.toBe(input);
      expect(result.value.hasOwnProperty('__proto__')).toBe(true);
    });

    test('applies operations', () => {
      const shape = new ObjectShape({}, null).check(() => [{ code: 'xxx' }]);

      expect(shape.try({})).toEqual({
        ok: false,
        issues: [{ code: 'xxx' }],
      });
    });
  });

  describe('_applyInputKeys', () => {
    test('does not call accessors of the prototype when a class instance is cloned', () => {
      const setterMock = vi.fn();

      class MockClass {
        key3 = 333;

        get key1() {
          return 111;
        }

        set key1(value) {
          setterMock(value);
        }
      }

      const shape1 = new ObjectShape({ key1: new Shape().convert(() => 'aaa'), key3: new Shape() }, null).exact();
      const shape2 = new ObjectShape(
        { key1: new Shape().convert(() => 'aaa') },
        new Shape().convert(() => 'bbb')
      );

      const output1 = shape1.parse(new MockClass());
      const output2 = shape2.parse(new MockClass());

      expect(output1).toBeInstanceOf(MockClass);
      expect(Object.entries(output1)).toEqual([
        ['key3', 333],
        ['key1', 'aaa'],
      ]);

      expect(output2).toBeInstanceOf(MockClass);
      expect(Object.entries(output2)).toEqual([
        ['key3', 'bbb'],
        ['key1', 'aaa'],
      ]);
      expect(setterMock).not.toHaveBeenCalled();
    });

    test('adds inherited keys to the clone of the input', () => {
      const prototype = { key1: 'aaa', key3: 'ccc' };
      const input = Object.assign(Object.create(prototype), { key2: 'bbb' });

      const shape = new ObjectShape({ key2: new Shape().convert(() => 111) }, new StringShape());
      const output = shape.parse(input);

      expect(Object.getPrototypeOf(output)).toBe(prototype);
      expect({ ...output }).toEqual({ key1: 'aaa', key2: 111, key3: 'ccc' });
      expect({ ...input }).toEqual({ key2: 'bbb' });
    });

    test('checks both known keys and indexed keys', () => {
      const valueShape1 = new MockShape();
      const valueShape2 = new MockShape();
      const restShape = new MockShape();

      const shape = new ObjectShape({ key1: valueShape1, key2: valueShape2 }, restShape);

      const input = { key1: 'aaa', key3: 'bbb' };

      const result = shape.try(input) as Ok;

      expect(result).toEqual({ ok: true, value: input });
      expect(result.value).toBe(input);
      expect(valueShape1._apply).toHaveBeenCalledTimes(1);
      expect(valueShape1._apply).toHaveBeenNthCalledWith(1, 'aaa', {}, 0);
      expect(valueShape2._apply).toHaveBeenCalledTimes(1);
      expect(valueShape2._apply).toHaveBeenNthCalledWith(1, undefined, {}, 0);
      expect(restShape._apply).toHaveBeenCalledTimes(1);
      expect(restShape._apply).toHaveBeenNthCalledWith(1, 'bbb', {}, 0);
    });

    test('raises multiple issues', () => {
      const valueShape1 = new Shape().check(() => [{ code: 'xxx' }]);
      const restShape = new Shape().check(() => [{ code: 'yyy' }]);

      const shape = new ObjectShape({ key1: valueShape1 }, restShape);

      const result = shape.try({ key2: 'aaa' }) as Ok;

      expect(result).toEqual({
        ok: false,
        issues: [
          { code: 'yyy', path: ['key2'] },
          { code: 'xxx', path: ['key1'] },
        ],
      });
    });

    test('clones the object if an indexed property value is changed', () => {
      const valueShape1 = new Shape();
      const restShape = new Shape().convert(() => 111);

      const shape = new ObjectShape({ key1: valueShape1 }, restShape);

      const input = { key1: 'aaa', key2: 'bbb' };

      const result = shape.try(input) as Ok;

      expect(result).toEqual({ ok: true, value: { key1: 'aaa', key2: 111 } });
      expect(result.value).not.toBe(input);
    });

    test('strip removes rest shape', () => {
      const shape = new ObjectShape({}, new Shape()).strip();

      expect(shape.restShape).toBeNull();
    });

    test('strips unknown properties', () => {
      const valueShape1 = new Shape();

      const shape = new ObjectShape({ key1: valueShape1 }, null).strip();

      const input = { key1: 'aaa', key2: 'bbb' };

      const result = shape.try(input) as Ok;

      expect(result).toEqual({ ok: true, value: { key1: 'aaa' } });
      expect(result.value).not.toBe(input);
    });

    test('returns the input as is if there are no properties to strip or change', () => {
      const shape = new ObjectShape({ key1: new Shape(), key2: new Shape() }, null).strip();
      const input1 = { key2: 'bbb', key1: 'aaa' };
      const input2 = { key2: 'bbb' };

      expect(shape.parse(input1)).toBe(input1);
      expect(shape.parse(input2)).toBe(input2);
    });

    test('strips all properties if there are no known keys', () => {
      const shape = new ObjectShape({}, null).strip();
      const input = {};

      expect(shape.parse(input)).toBe(input);
      expect(shape.parse({ '': 111 })).toEqual({});
      expect(shape.parse({ undefined: 111 })).toEqual({});
    });

    test('strips unknown properties of a class instance that has accessors', () => {
      class MockClass {
        key3 = 333;

        get key1() {
          return 111;
        }
      }

      const shape = new ObjectShape({ key1: new Shape(), key2: new Shape().convert(() => 222) }, null).strip();
      const output = shape.parse(new MockClass());

      expect(output).toBeInstanceOf(MockClass);
      expect(Object.entries(output)).toEqual([
        ['key1', 111],
        ['key2', 222],
      ]);
    });

    test('returns a class instance as is if there are no properties to strip or change', () => {
      class MockClass {
        key1 = 111;
      }

      const shape = new ObjectShape({ key1: new Shape(), key2: new Shape() }, null).strip();
      const input = new MockClass();

      expect(shape.parse(input)).toBe(input);
    });

    test('orders present properties of a stripped object by shape keys', () => {
      const shape = new ObjectShape(
        { key1: new Shape(), key2: new Shape().optional(222), key3: new Shape(), key5: new Shape() },
        null
      ).strip();

      expect(Object.keys(shape.parse({ key3: 333, key4: 444, key1: 111 }))).toEqual(['key1', 'key2', 'key3']);
      expect(Object.keys(shape.parse({ key3: 333, key1: 111 }))).toEqual(['key1', 'key2', 'key3']);
    });

    test('does not strip properties that conform to the rest shape', () => {
      const shape = new ObjectShape({ key1: new StringShape().coerce() }, new NumberShape(), undefined, 'stripped');

      expect(shape.parse({ key1: 111, key2: 222 })).toEqual({ key1: '111', key2: 222 });
      expect(shape.try({ key1: 111, key2: 'aaa' }).ok).toBe(false);
    });

    test('strips unknown properties if property value has changed', () => {
      const valueShape1 = new Shape().convert(() => 111);

      const shape = new ObjectShape({ key1: valueShape1 }, null).strip();

      const input = { key1: 'aaa', key2: 'bbb' };

      const result = shape.try(input) as Ok;

      expect(result).toEqual({ ok: true, value: { key1: 111 } });
      expect(result.value).not.toBe(input);
    });

    test('raises an issue if unknown property is encountered when maxIssues is 1', () => {
      const valueShape1 = new Shape();

      const shape = new ObjectShape({ key1: valueShape1 }, null).exact();

      const input = { key1: 'aaa', key2: 'bbb', key3: 'ccc' };

      const result = shape.try(input, { maxIssues: 1 });

      expect(result).toEqual({
        ok: false,
        issues: [
          {
            code: CODE_OBJECT_EXACT,
            input,
            message: 'Must not have unknown keys: "key2"',
            param: ['key2'],
          },
        ],
      });
    });

    test('raises an issue if with all unknown properties', () => {
      const valueShape1 = new Shape();

      const shape = new ObjectShape({ key1: valueShape1 }, null).exact();

      const input = { key1: 'aaa', key2: 'bbb', key3: 'ccc' };

      const result = shape.try(input);

      expect(result).toEqual({
        ok: false,
        issues: [
          {
            code: CODE_OBJECT_EXACT,
            input,
            message: 'Must not have unknown keys: "key2", "key3"',
            param: ['key2', 'key3'],
          },
        ],
      });
    });

    test('applies operations', () => {
      const shape = new ObjectShape({}, new Shape()).check(() => [{ code: 'xxx' }]);

      expect(shape.try({})).toEqual({
        ok: false,
        issues: [{ code: 'xxx' }],
      });
    });

    test('detects an absent key if there are 32 or more keys', () => {
      for (const keyCount of [32, 33, 40, 70, 120]) {
        const keys = Array.from({ length: keyCount }, (_, index) => 'key' + index);
        const shape = new ObjectShape(Object.fromEntries(keys.map(key => [key, new StringShape()])), null);

        // The last key is absent
        const input = Object.fromEntries(keys.slice(0, -1).map(key => [key, 'aaa']));

        const result = {
          ok: false,
          issues: [{ code: CODE_TYPE_STRING, path: ['key' + (keyCount - 1)], message: MESSAGE_TYPE_STRING }],
        };

        expect(shape.strip().try(input)).toEqual(result);
        expect(shape.exact().try(input)).toEqual(result);
      }
    });

    test('parses keys in an arbitrary order', () => {
      const shape = new ObjectShape(
        { key1: new StringShape(), key2: new Shape().alter(value => value + 1), key3: new StringShape() },
        null
      ).strip();

      expect(shape.parse({ key3: 'ccc', key4: 'ddd', key2: 222, key1: 'aaa' })).toEqual({
        key1: 'aaa',
        key2: 223,
        key3: 'ccc',
      });
    });

    test('raises issues in the order of input keys, then for unknown keys, and then for absent keys', () => {
      const shape = new ObjectShape(
        { key1: new StringShape(), key2: new StringShape(), key3: new StringShape() },
        null
      ).exact();

      const result = shape.try({ key3: 111, key4: 222, key2: 333 }) as Err;

      expect(result.issues.map(issue => [issue.code, issue.path, issue.param])).toEqual([
        [CODE_TYPE_STRING, ['key3'], undefined],
        [CODE_TYPE_STRING, ['key2'], undefined],
        [CODE_OBJECT_EXACT, undefined, ['key4']],
        [CODE_TYPE_STRING, ['key1'], undefined],
      ]);
    });

    test('raises an issue for the first invalid key of the input when maxIssues is 1', () => {
      const shape = new ObjectShape({ key1: new StringShape(), key2: new StringShape() }, null).exact();

      const result1 = shape.try({ key2: 111, key3: 222, key1: 333 }, { maxIssues: 1 }) as Err;
      const result2 = shape.try({ key3: 222, key2: 111, key1: 333 }, { maxIssues: 1 }) as Err;

      expect(result1.issues.length).toBe(1);
      expect(result1.issues[0].path).toEqual(['key2']);

      expect(result2.issues.length).toBe(1);
      expect(result2.issues[0].code).toBe(CODE_OBJECT_EXACT);
    });

    test('stops after the maximum number of issues is reached', () => {
      const shape = new ObjectShape(
        { key1: new StringShape(), key2: new StringShape(), key3: new StringShape() },
        null
      ).exact();

      const result = shape.try({ key3: 111, key2: 222, key1: 333 }, { maxIssues: 2 }) as Err;

      expect(result.issues.map(issue => issue.path)).toEqual([['key3'], ['key2']]);
    });

    test('passes the number of issues that can still be raised to property shapes', () => {
      const maxIssuesLog: unknown[] = [];

      const valueShape = new Shape().check((_value, _param, options) => {
        maxIssuesLog.push(options.maxIssues);
        return [{ code: 'xxx' }];
      });

      const shape = new ObjectShape({ key1: valueShape, key2: valueShape, key3: valueShape }, null).exact();

      const result = shape.try({ key1: 111, key4: 222 }, { maxIssues: 3 }) as Err;

      // The issue for unknown keys is raised after key1 is parsed, and before absent keys are parsed
      expect(result.issues.length).toBe(3);
      expect(maxIssuesLog).toEqual([3, 1]);
    });

    test('raises an issue for unknown keys if no more issues can be raised after it', () => {
      const shape = new ObjectShape(
        { key1: new StringShape(), key2: new StringShape(), key3: new StringShape() },
        null
      ).exact();

      const input = { key3: 111, key4: 222, key2: 333, key5: 444 };

      const result1 = shape.try(input, { maxIssues: 2 }) as Err;
      const result2 = shape.try(input, { maxIssues: 3 }) as Err;

      // Keys that follow the unknown key aren't parsed
      expect(result1.issues.map(issue => [issue.code, issue.path, issue.param])).toEqual([
        [CODE_TYPE_STRING, ['key3'], undefined],
        [CODE_OBJECT_EXACT, undefined, ['key4']],
      ]);

      expect(result2.issues.map(issue => [issue.code, issue.path, issue.param])).toEqual([
        [CODE_TYPE_STRING, ['key3'], undefined],
        [CODE_TYPE_STRING, ['key2'], undefined],
        [CODE_OBJECT_EXACT, undefined, ['key4', 'key5']],
      ]);
    });

    test('does not add absent keys when unknown properties are stripped', () => {
      const shape = new ObjectShape({ key1: new Shape(), key2: new Shape() }, null).strip();

      expect(shape.parse({ key2: 'bbb', key3: 'ccc' })).toStrictEqual({ key2: 'bbb' });
      expect(shape.parse({ key2: undefined, key3: 'ccc' })).toStrictEqual({ key2: undefined });
    });

    test('preserves the prototype when unknown properties are stripped', () => {
      class Foo {
        key1 = 'aaa';
        key2 = 'bbb';
      }

      const shape = new ObjectShape({ key1: new Shape() }, null).strip();

      const output1 = shape.parse(new Foo());
      const output2 = shape.parse(Object.assign(Object.create(null), new Foo()));

      expect(output1).toBeInstanceOf(Foo);
      expect(Object.keys(output1)).toEqual(['key1']);

      expect(Object.getPrototypeOf(output2)).toBeNull();
      expect(Object.keys(output2)).toEqual(['key1']);
    });

    test('safely assigns __proto__ when unknown properties are stripped', () => {
      const propShapes = Object.defineProperty({}, '__proto__', { value: new Shape(), enumerable: true });

      const shape = new ObjectShape(propShapes, null).strip();

      const output = shape.parse(JSON.parse('{"__proto__":{"key1":"aaa"},"key2":"bbb"}'));

      expect(Object.getPrototypeOf(output)).toBe(Object.prototype);
      expect(Object.getOwnPropertyNames(output)).toEqual(['__proto__']);
      expect(output['__proto__' as never]).toEqual({ key1: 'aaa' });
    });

    test('applies operations to the stripped output even if there are issues', () => {
      const cbMock = vi.fn();

      const shape = new ObjectShape({ key1: new StringShape(), key2: new Shape().convert(() => 222) }, null)
        .strip()
        .check(cbMock, { tolerance: 'auto' });

      shape.try({ key1: 111, key2: 'bbb', key3: 'ccc' });
      shape.try({ key1: 111, key3: 'ccc' });

      expect(cbMock).toHaveBeenCalledTimes(2);
      expect(cbMock.mock.calls[0][0]).toEqual({ key1: 111, key2: 222 });
      expect(cbMock.mock.calls[1][0]).toEqual({ key1: 111, key2: 222 });
    });
  });

  describe('async', () => {
    test('does not call accessors of the prototype when a class instance is cloned', async () => {
      const setterMock = vi.fn();

      class MockClass {
        key3 = 333;

        get key1() {
          return 111;
        }

        set key1(value) {
          setterMock(value);
        }
      }

      const shape = new ObjectShape({ key1: new Shape().convertAsync(() => Promise.resolve('aaa')) }, null);
      const output = await shape.parseAsync(new MockClass());

      expect(output).toBeInstanceOf(MockClass);
      expect(Object.entries(output)).toEqual([
        ['key3', 333],
        ['key1', 'aaa'],
      ]);
      expect(setterMock).not.toHaveBeenCalled();
    });

    test('adds inherited keys to the clone of the input', async () => {
      const prototype = { key1: 'aaa', key3: 'ccc' };
      const input = Object.assign(Object.create(prototype), { key2: 'bbb' });

      const shape = new ObjectShape(
        { key1: new StringShape(), key2: new Shape().convertAsync(() => Promise.resolve(111)) },
        null
      );

      const output1 = await shape.parseAsync(input);
      const output2 = await shape.strip().parseAsync(input);

      expect(Object.getPrototypeOf(output1)).toBe(prototype);
      expect({ ...output1 }).toEqual({ key1: 'aaa', key2: 111, key3: 'ccc' });

      expect(Object.getPrototypeOf(output2)).toBe(prototype);
      expect({ ...output2 }).toEqual({ key1: 'aaa', key2: 111 });

      expect({ ...input }).toEqual({ key2: 'bbb' });
    });

    test('raises an issue for a non-object input value', async () => {
      const shape = new ObjectShape({}, new AsyncMockShape());

      await expect(shape.tryAsync('')).resolves.toEqual({
        ok: false,
        issues: [{ code: CODE_TYPE_OBJECT, input: '', message: MESSAGE_TYPE_OBJECT }],
      });
    });

    test('checks both known keys and indexed keys', async () => {
      const valueShape1 = new AsyncMockShape();
      const valueShape2 = new MockShape();
      const restShape = new MockShape();

      const shape = new ObjectShape({ key1: valueShape1, key2: valueShape2 }, restShape);

      const input = { key1: 'aaa', key3: 'bbb' };

      const result = (await shape.tryAsync(input)) as Ok;

      expect(result).toEqual({ ok: true, value: input });
      expect(result.value).toBe(input);
      expect(valueShape1._applyAsync).toHaveBeenCalledTimes(1);
      expect(valueShape1._applyAsync).toHaveBeenNthCalledWith(1, 'aaa', {}, 0);
      expect(valueShape2._apply).toHaveBeenCalledTimes(1);
      expect(valueShape2._apply).toHaveBeenNthCalledWith(1, undefined, {}, 0);
      expect(restShape._apply).toHaveBeenCalledTimes(1);
      expect(restShape._apply).toHaveBeenNthCalledWith(1, 'bbb', {}, 0);
    });

    test('raises issues in the order of shape keys', async () => {
      const shape = new ObjectShape(
        { key1: new AsyncMockShape().check(() => [{ code: 'xxx' }]), key2: new Shape().check(() => [{ code: 'yyy' }]) },
        null
      );

      const input = { key2: 111, key1: 222 };

      await expect(shape.tryAsync(input)).resolves.toEqual({
        ok: false,
        issues: [
          { code: 'xxx', path: ['key1'] },
          { code: 'yyy', path: ['key2'] },
        ],
      });

      await expect(shape.tryAsync(input, { maxIssues: 1 })).resolves.toEqual({
        ok: false,
        issues: [{ code: 'xxx', path: ['key1'] }],
      });
    });

    test('parses each key once if there are 32 or more keys', async () => {
      for (const keyCount of [32, 33, 40, 70]) {
        const valueShape = new AsyncMockShape();
        const keys = Array.from({ length: keyCount }, (_, index) => 'key' + index);
        const shape = new ObjectShape(Object.fromEntries(keys.map(key => [key, valueShape])), null).exact();

        // The first and the last keys are absent
        const input = Object.fromEntries(keys.slice(1, -1).map(key => [key, key]));

        await shape.parseAsync(input);

        expect(vi.mocked(valueShape._applyAsync).mock.calls.map(args => args[0])).toEqual([
          ...keys.slice(1, -1),
          undefined,
          undefined,
        ]);
      }
    });

    test('raises multiple issues', async () => {
      const valueShape1 = new Shape().check(() => [{ code: 'xxx' }]);
      const restShape = new AsyncMockShape().check(() => [{ code: 'yyy' }]);

      const shape = new ObjectShape({ key1: valueShape1 }, restShape);

      const result = await shape.tryAsync({ key2: 'aaa' });

      expect(result).toEqual({
        ok: false,
        issues: [
          { code: 'yyy', path: ['key2'] },
          { code: 'xxx', path: ['key1'] },
        ],
      });
    });

    test('stops after the maximum number of issues is reached', async () => {
      const valueShape1 = new AsyncMockShape().check(() => [{ code: 'xxx' }]);
      const valueShape2 = new AsyncMockShape().check(() => [{ code: 'yyy' }]);
      const valueShape3 = new AsyncMockShape().check(() => [{ code: 'zzz' }]);

      const shape = new ObjectShape({ key1: valueShape1, key2: valueShape2, key3: valueShape3 }, null);

      await expect(shape.tryAsync({}, { maxIssues: 2 })).resolves.toEqual({
        ok: false,
        issues: [
          { code: 'xxx', path: ['key1'] },
          { code: 'yyy', path: ['key2'] },
        ],
      });

      expect(valueShape3._applyAsync).not.toHaveBeenCalled();
    });

    test('passes the number of issues that can still be raised to property shapes', async () => {
      const maxIssuesLog: unknown[] = [];

      const valueShape = new AsyncMockShape().check((_value, _param, options) => {
        maxIssuesLog.push(options.maxIssues);
        return [{ code: 'xxx' }];
      });

      const shape = new ObjectShape({ key1: valueShape, key2: valueShape, key3: valueShape }, null).exact();

      const result = (await shape.tryAsync({ key4: 111 }, { maxIssues: 3 })) as Err;

      // The issue for unknown keys is raised first
      expect(result.issues.length).toBe(3);
      expect(maxIssuesLog).toEqual([2, 1]);
    });

    test('clones the object if an indexed property value is changed', async () => {
      const valueShape1 = new Shape();
      const restShape = new Shape().convertAsync(() => Promise.resolve(111));

      const shape = new ObjectShape({ key1: valueShape1 }, restShape);

      const input = { key1: 'aaa', key2: 'bbb' };

      const result = (await shape.tryAsync(input)) as Ok;

      expect(result).toEqual({ ok: true, value: { key1: 'aaa', key2: 111 } });
      expect(result.value).not.toBe(input);
    });

    test('strips unknown properties', async () => {
      const shape = new ObjectShape({ key1: new AsyncMockShape() }, null).strip();

      const input = { key1: 'aaa', key2: 'bbb' };

      const result = (await shape.tryAsync(input)) as Ok;

      expect(result).toEqual({ ok: true, value: { key1: 'aaa' } });
      expect(result.value).not.toBe(input);
    });

    test('returns the input as is if there are no properties to strip or change', async () => {
      const shape = new ObjectShape({ key1: new AsyncMockShape(), key2: new Shape() }, null).strip();
      const input1 = { key2: 'bbb', key1: 'aaa' };
      const input2 = { key2: 'bbb' };

      await expect(shape.parseAsync(input1)).resolves.toBe(input1);
      await expect(shape.parseAsync(input2)).resolves.toBe(input2);
    });

    test('returns a class instance as is if there are no properties to strip or change', async () => {
      class MockClass {
        key1 = 111;
      }

      const shape = new ObjectShape({ key1: new AsyncMockShape(), key2: new Shape() }, null).strip();
      const input = new MockClass();

      await expect(shape.parseAsync(input)).resolves.toBe(input);
    });

    test('orders present properties of a stripped object by shape keys', async () => {
      const shape = new ObjectShape(
        { key1: new AsyncMockShape(), key2: new Shape().optional(222), key3: new Shape(), key5: new Shape() },
        null
      ).strip();

      const output1 = await shape.parseAsync({ key3: 333, key4: 444, key1: 111 });
      const output2 = await shape.parseAsync({ key3: 333, key1: 111 });

      expect(Object.keys(output1)).toEqual(['key1', 'key2', 'key3']);
      expect(Object.keys(output2)).toEqual(['key1', 'key2', 'key3']);
    });

    test('does not add absent keys when unknown properties are stripped', async () => {
      const shape = new ObjectShape({ key1: new AsyncMockShape(), key2: new Shape() }, null).strip();

      await expect(shape.parseAsync({ key2: 'bbb', key3: 'ccc' })).resolves.toStrictEqual({ key2: 'bbb' });
      await expect(shape.parseAsync({ key2: undefined, key3: 'ccc' })).resolves.toStrictEqual({ key2: undefined });
    });

    test('preserves the prototype when unknown properties are stripped', async () => {
      class MockClass {
        key1 = 111;
        key2 = 222;
      }

      const output = await new ObjectShape({ key1: new AsyncMockShape() }, null).strip().parseAsync(new MockClass());

      expect(output).toBeInstanceOf(MockClass);
      expect(Object.keys(output)).toEqual(['key1']);
    });

    test('does not strip properties that conform to the rest shape', async () => {
      const shape = new ObjectShape(
        { key1: new AsyncMockShape(), key2: new StringShape().coerce() },
        new NumberShape(),
        undefined,
        'stripped'
      );

      await expect(shape.parseAsync({ key1: 'aaa', key2: 222, key3: 333 })).resolves.toEqual({
        key1: 'aaa',
        key2: '222',
        key3: 333,
      });
    });

    test('strips unknown properties if property value has changed', async () => {
      const valueShape1 = new Shape().convertAsync(() => Promise.resolve(111));

      const shape = new ObjectShape({ key1: valueShape1 }, null).strip();

      const input = { key1: 'aaa', key2: 'bbb' };

      const result = (await shape.tryAsync(input)) as Ok;

      expect(result).toEqual({ ok: true, value: { key1: 111 } });
      expect(result.value).not.toBe(input);
    });

    test('raises an issue if unknown property is encountered when maxIssues is 1', async () => {
      const shape = new ObjectShape({ key1: new AsyncMockShape() }, null).exact();

      const input = { key1: 'aaa', key2: 'bbb', key3: 'ccc' };

      const result = await shape.tryAsync(input, { maxIssues: 1 });

      expect(result).toEqual({
        ok: false,
        issues: [
          {
            code: CODE_OBJECT_EXACT,
            input,
            message: 'Must not have unknown keys: "key2"',
            param: ['key2'],
          },
        ],
      });
    });

    test('raises an issue if with all unknown properties', async () => {
      const shape = new ObjectShape({ key1: new AsyncMockShape() }, null).exact();

      const input = { key1: 'aaa', key2: 'bbb', key3: 'ccc' };

      const result = await shape.tryAsync(input);

      expect(result).toEqual({
        ok: false,
        issues: [
          {
            code: CODE_OBJECT_EXACT,
            input,
            message: 'Must not have unknown keys: "key2", "key3"',
            param: ['key2', 'key3'],
          },
        ],
      });
    });

    test('raises an issue with all unknown properties if more than one issue can be raised', async () => {
      const valueShape1 = new AsyncMockShape().check(() => [{ code: 'xxx' }]);
      const valueShape2 = new AsyncMockShape();

      const shape = new ObjectShape({ key1: valueShape1, key2: valueShape2 }, null).exact();

      const input = { key1: 'aaa', key3: 'ccc', key4: 'ddd' };

      const result = await shape.tryAsync(input, { maxIssues: 2 });

      expect(result).toEqual({
        ok: false,
        issues: [
          {
            code: CODE_OBJECT_EXACT,
            input,
            message: 'Must not have unknown keys: "key3", "key4"',
            param: ['key3', 'key4'],
          },
          { code: 'xxx', path: ['key1'] },
        ],
      });

      expect(valueShape2._applyAsync).not.toHaveBeenCalled();
    });

    test('applies operations', async () => {
      const shape = new ObjectShape({}, new AsyncMockShape()).check(() => [{ code: 'xxx' }]);

      const result = await shape.tryAsync({});

      expect(result).toEqual({
        ok: false,
        issues: [{ code: 'xxx' }],
      });
    });

    test('does not swallow errors', async () => {
      const shape = new ObjectShape(
        {
          aaa: new AsyncMockShape(),
          bbb: new AsyncMockShape().check(() => {
            throw new Error('expected');
          }),
        },
        null
      );

      await expect(shape.tryAsync({ aaa: 111, bbb: 222 })).rejects.toEqual(new Error('expected'));
    });
  });
});
