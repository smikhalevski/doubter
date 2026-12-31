import { describe, expect, test, vi } from 'vitest';
import { CODE_TYPE_OBJECT, CODE_TYPE_STRING, MESSAGE_TYPE_OBJECT, MESSAGE_TYPE_STRING } from '../../main/constants.ts';
import type { Ok } from '../../main/index.ts';
import { ObjectShape, RecordShape, Shape, StringShape } from '../../main/index.ts';
import { anyKeyShape } from '../../main/shape/RecordShape.ts';
import { AsyncMockShape, MockShape } from './mocks.ts';

describe('RecordShape', () => {
  test('raises an issue for a non-object input value', () => {
    const valueShape = new Shape();

    const shape = new RecordShape(anyKeyShape, valueShape);

    expect(shape.try('')).toEqual({
      ok: false,
      issues: [{ code: CODE_TYPE_OBJECT, input: '', message: MESSAGE_TYPE_OBJECT }],
    });
  });

  test('checks values', () => {
    const valueShape = new Shape().check(() => [{ code: 'xxx' }]);

    const shape = new RecordShape(anyKeyShape, valueShape);

    expect(shape.try({ key1: 'aaa', key2: 'bbb' })).toEqual({
      ok: false,
      issues: [
        { code: 'xxx', path: ['key1'] },
        { code: 'xxx', path: ['key2'] },
      ],
    });
  });

  test('checks keys and values', () => {
    const keyShape = new Shape().check(() => [{ code: 'xxx' }]);
    const valueShape = new Shape().check(() => [{ code: 'yyy' }]);

    const shape = new RecordShape(keyShape, valueShape);

    expect(shape.try({ key1: 'aaa', key2: 'bbb' })).toEqual({
      ok: false,
      issues: [
        { code: 'xxx', path: ['key1'] },
        { code: 'yyy', path: ['key1'] },
        { code: 'xxx', path: ['key2'] },
        { code: 'yyy', path: ['key2'] },
      ],
    });
  });

  test('raises an issue of a value at the input key', () => {
    const shape = new RecordShape(
      new Shape().alter(key => key + 'xxx'),
      new Shape().check(() => [{ code: 'yyy' }])
    );

    expect(shape.try({ key1: 'aaa' })).toEqual({
      ok: false,
      issues: [{ code: 'yyy', path: ['key1'] }],
    });
  });

  test('raises a single issue issues when maxIssues is 1', () => {
    const keyShape = new Shape().check(() => [{ code: 'xxx' }]);
    const valueShape = new Shape().check(() => [{ code: 'yyy' }]);

    const shape = new RecordShape(keyShape, valueShape);

    expect(shape.try({ key1: 'aaa', key2: 'bbb' }, { maxIssues: 1 })).toEqual({
      ok: false,
      issues: [{ code: 'xxx', path: ['key1'] }],
    });
  });

  test('stops after the maximum number of issues is reached', () => {
    const keyShape = new MockShape().check(() => [{ code: 'xxx' }]);
    const valueShape = new MockShape().check(() => [{ code: 'yyy' }]);

    const shape = new RecordShape(keyShape, valueShape);

    expect(shape.try({ key1: 'aaa', key2: 'bbb' }, { maxIssues: 3 })).toEqual({
      ok: false,
      issues: [
        { code: 'xxx', path: ['key1'] },
        { code: 'yyy', path: ['key1'] },
        { code: 'xxx', path: ['key2'] },
      ],
    });

    expect(keyShape._apply).toHaveBeenCalledTimes(2);
    expect(valueShape._apply).toHaveBeenCalledTimes(1);
  });

  test('passes the number of issues that can still be raised to key and value shapes', () => {
    const maxIssuesLog: unknown[] = [];

    const shape = new Shape().check((_value, _param, options) => {
      maxIssuesLog.push(options.maxIssues);
      return [{ code: 'xxx' }];
    });

    new RecordShape(shape, shape).try({ key1: 'aaa', key2: 'bbb', key3: 'ccc' }, { maxIssues: 4 });

    expect(maxIssuesLog).toEqual([4, 3, 2, 1]);
  });

  test('converts keys', () => {
    const keyShape = new Shape().convert(value => value.toUpperCase());
    const valueShape = new Shape();

    const shape = new RecordShape(keyShape, valueShape);

    const input = { key1: 'aaa', key2: 'bbb' };

    const result = shape.try(input) as Ok;

    expect(result).toEqual({ ok: true, value: { KEY1: 'aaa', KEY2: 'bbb' } });
    expect(result.value).not.toBe(input);
  });

  test('converts values', () => {
    const keyShape = new Shape();
    const valueShape = new Shape().convert(value => value.toUpperCase());

    const shape = new RecordShape(keyShape, valueShape);

    const input = { key1: 'aaa', key2: 'bbb' };

    const result = shape.try(input) as Ok;

    expect(result).toEqual({ ok: true, value: { key1: 'AAA', key2: 'BBB' } });
    expect(result.value).not.toBe(input);
  });

  test('applies operations', () => {
    const shape = new RecordShape(anyKeyShape, new Shape()).check(() => [{ code: 'xxx' }]);

    expect(shape.try({})).toEqual({
      ok: false,
      issues: [{ code: 'xxx' }],
    });
  });

  test('does not call accessors of the prototype when a class instance is cloned', () => {
    const setterMock = vi.fn();

    class MockClass {
      get key1() {
        return 111;
      }

      set key1(value) {
        setterMock(value);
      }
    }

    const input = Object.defineProperty(new MockClass(), 'key1', { value: 222, enumerable: true });
    const output = new RecordShape(
      anyKeyShape,
      new Shape().convert(() => 'aaa')
    ).parse(input);

    expect(output).toBeInstanceOf(MockClass);
    expect(Object.entries(output)).toEqual([['key1', 'aaa']]);
    expect(setterMock).not.toHaveBeenCalled();
  });

  describe('at', () => {
    test('returns value shape for string and number keys', () => {
      const valueShape = new Shape();
      const shape = new RecordShape(anyKeyShape, valueShape);

      expect(shape.at('aaa')).toBe(valueShape);
      expect(shape.at(111)).toBe(valueShape);
      expect(shape.at(111.222)).toBe(valueShape);
      expect(shape.at(null)).toBeNull();
      expect(shape.at(Symbol())).toBeNull();
    });
  });

  describe('deepPartial', () => {
    test('marks values as optional', () => {
      const shape = new RecordShape(new StringShape(), new StringShape()).deepPartial();

      expect(shape.parse({ key1: undefined })).toEqual({ key1: undefined });
      expect(shape.parse({ key1: 'aaa' })).toEqual({ key1: 'aaa' });

      expect(shape.try({ key1: 111 })).toEqual({
        ok: false,
        issues: [{ code: CODE_TYPE_STRING, input: 111, message: MESSAGE_TYPE_STRING, path: ['key1'] }],
      });
    });

    test('parses deep partial values', () => {
      const shape = new RecordShape(
        new StringShape(),
        new ObjectShape({ key1: new StringShape() }, null)
      ).deepPartial();

      expect(shape.parse({ aaa: undefined })).toEqual({ aaa: undefined });
      expect(shape.parse({ aaa: { key1: undefined } })).toEqual({ aaa: { key1: undefined } });
      expect(shape.parse({ aaa: { key1: 'aaa' } })).toEqual({ aaa: { key1: 'aaa' } });

      expect(shape.try({ aaa: { key1: 111 } })).toEqual({
        ok: false,
        issues: [
          {
            code: CODE_TYPE_STRING,
            input: 111,
            message: MESSAGE_TYPE_STRING,
            path: ['aaa', 'key1'],
          },
        ],
      });
    });
  });

  describe('async', () => {
    test('does not call accessors of the prototype when a class instance is cloned', async () => {
      const setterMock = vi.fn();

      class MockClass {
        get key1() {
          return 111;
        }

        set key1(value) {
          setterMock(value);
        }
      }

      const input = Object.defineProperty(new MockClass(), 'key1', { value: 222, enumerable: true });
      const output = await new RecordShape(
        anyKeyShape,
        new Shape().convertAsync(() => Promise.resolve('aaa'))
      ).parseAsync(input);

      expect(output).toBeInstanceOf(MockClass);
      expect(Object.entries(output)).toEqual([['key1', 'aaa']]);
      expect(setterMock).not.toHaveBeenCalled();
    });

    test('raises an issue for a non-object input value', async () => {
      const shape = new RecordShape(anyKeyShape, new AsyncMockShape());

      await expect(shape.tryAsync('')).resolves.toEqual({
        ok: false,
        issues: [{ code: CODE_TYPE_OBJECT, input: '', message: MESSAGE_TYPE_OBJECT }],
      });
    });

    test('checks values', async () => {
      const valueShape = new AsyncMockShape().check(() => [{ code: 'xxx' }]);

      const shape = new RecordShape(anyKeyShape, valueShape);

      await expect(shape.tryAsync({ key1: 'aaa', key2: 'bbb' })).resolves.toEqual({
        ok: false,
        issues: [
          { code: 'xxx', path: ['key1'] },
          { code: 'xxx', path: ['key2'] },
        ],
      });
    });

    test('checks keys and values', async () => {
      const keyShape = new AsyncMockShape().check(() => [{ code: 'xxx' }]);
      const valueShape = new AsyncMockShape().check(() => [{ code: 'yyy' }]);

      const shape = new RecordShape(keyShape, valueShape);

      await expect(shape.tryAsync({ key1: 'aaa', key2: 'bbb' })).resolves.toEqual({
        ok: false,
        issues: [
          { code: 'xxx', path: ['key1'] },
          { code: 'yyy', path: ['key1'] },
          { code: 'xxx', path: ['key2'] },
          { code: 'yyy', path: ['key2'] },
        ],
      });
    });

    test('raises an issue of a value at the input key', async () => {
      const shape = new RecordShape(
        new AsyncMockShape().alter(key => key + 'xxx'),
        new Shape().check(() => [{ code: 'yyy' }])
      );

      await expect(shape.tryAsync({ key1: 'aaa' })).resolves.toEqual({
        ok: false,
        issues: [{ code: 'yyy', path: ['key1'] }],
      });
    });

    test('does not invoke the value shape if the previous key shape has raised an issue when maxIssues is 1', async () => {
      const keyShape = new AsyncMockShape().check(() => [{ code: 'xxx' }]);
      const valueShape = new AsyncMockShape();

      await new RecordShape(keyShape, valueShape).tryAsync({ key1: 'aaa', key2: 'bbb' }, { maxIssues: 1 });

      expect(keyShape._applyAsync).toHaveBeenCalledTimes(1);
      expect(valueShape._applyAsync).not.toHaveBeenCalled();
    });

    test('does not invoke the key shape if the previous value shape has raised an issue when maxIssues is 1', async () => {
      const keyShape = new AsyncMockShape();
      const valueShape = new AsyncMockShape().check(() => [{ code: 'xxx' }]);

      await new RecordShape(keyShape, valueShape).tryAsync({ key1: 'aaa', key2: 'bbb' }, { maxIssues: 1 });

      expect(keyShape._applyAsync).toHaveBeenCalledTimes(1);
      expect(valueShape._applyAsync).toHaveBeenCalledTimes(1);
    });

    test('stops after the maximum number of issues is reached', async () => {
      const keyShape = new AsyncMockShape().check(() => [{ code: 'xxx' }]);
      const valueShape = new AsyncMockShape().check(() => [{ code: 'yyy' }]);

      const result = await new RecordShape(keyShape, valueShape).tryAsync(
        { key1: 'aaa', key2: 'bbb' },
        { maxIssues: 3 }
      );

      expect(result).toEqual({
        ok: false,
        issues: [
          { code: 'xxx', path: ['key1'] },
          { code: 'yyy', path: ['key1'] },
          { code: 'xxx', path: ['key2'] },
        ],
      });

      expect(keyShape._applyAsync).toHaveBeenCalledTimes(2);
      expect(valueShape._applyAsync).toHaveBeenCalledTimes(1);
    });

    test('passes the number of issues that can still be raised to key and value shapes', async () => {
      const maxIssuesLog: unknown[] = [];

      const shape = new AsyncMockShape().check((_value, _param, options) => {
        maxIssuesLog.push(options.maxIssues);
        return [{ code: 'xxx' }];
      });

      await new RecordShape(shape, shape).tryAsync({ key1: 'aaa', key2: 'bbb', key3: 'ccc' }, { maxIssues: 4 });

      expect(maxIssuesLog).toEqual([4, 3, 2, 1]);
    });

    test('raises multiple issues', async () => {
      const keyShape = new AsyncMockShape().check(() => [{ code: 'xxx' }]);
      const valueShape = new AsyncMockShape().check(() => [{ code: 'yyy' }]);

      const shape = new RecordShape(keyShape, valueShape);

      await expect(shape.tryAsync({ key1: 'aaa', key2: 'bbb' })).resolves.toEqual({
        ok: false,
        issues: [
          { code: 'xxx', path: ['key1'] },
          { code: 'yyy', path: ['key1'] },
          { code: 'xxx', path: ['key2'] },
          { code: 'yyy', path: ['key2'] },
        ],
      });
    });

    test('converts keys', async () => {
      const keyShape = new Shape().convertAsync(value => Promise.resolve(value.toUpperCase()));
      const valueShape = new Shape();

      const shape = new RecordShape(keyShape, valueShape);

      const input = { key1: 'aaa', key2: 'bbb' };

      const result = (await shape.tryAsync(input)) as Ok;

      expect(result).toEqual({ ok: true, value: { KEY1: 'aaa', KEY2: 'bbb' } });
      expect(result.value).not.toBe(input);
    });

    test('converts values', async () => {
      const keyShape = new Shape();
      const valueShape = new Shape().convertAsync(value => Promise.resolve(value.toUpperCase()));

      const shape = new RecordShape(keyShape, valueShape);

      const input = { key1: 'aaa', key2: 'bbb' };

      const result = (await shape.tryAsync(input)) as Ok;

      expect(result).toEqual({ ok: true, value: { key1: 'AAA', key2: 'BBB' } });
      expect(result.value).not.toBe(input);
    });

    test('applies operations', async () => {
      const shape = new RecordShape(anyKeyShape, new AsyncMockShape()).check(() => [{ code: 'xxx' }]);

      await expect(shape.tryAsync({})).resolves.toEqual({
        ok: false,
        issues: [{ code: 'xxx' }],
      });
    });

    test('does not swallow errors thrown by value shape', async () => {
      const shape = new RecordShape(
        new AsyncMockShape(),
        new AsyncMockShape().check(() => {
          throw new Error('expected');
        })
      );

      await expect(shape.tryAsync({ aaa: 111 })).rejects.toEqual(new Error('expected'));
    });

    test('does not swallow errors thrown by key shape', async () => {
      const keyCheck = vi
        .fn()
        .mockImplementationOnce(value => value)
        .mockImplementationOnce(() => {
          throw new Error('expected');
        });

      const shape = new RecordShape(new AsyncMockShape().check(keyCheck), new AsyncMockShape());

      await expect(shape.tryAsync({ aaa: 111, bbb: 222 })).rejects.toEqual(new Error('expected'));
    });

    test('preserves unchanged entries that follow a changed entry', async () => {
      const shape = new RecordShape(
        anyKeyShape,
        new Shape().alterAsync(value => Promise.resolve(value === 'aaa' ? 'xxx' : value))
      );

      await expect(shape.parseAsync({ key1: 'aaa', key2: 'bbb', key3: 'ccc' })).resolves.toEqual({
        key1: 'xxx',
        key2: 'bbb',
        key3: 'ccc',
      });
    });

    test('parses the same keys as in the sync mode', async () => {
      const input = Object.assign(Object.create({ key1: 111 }), { key2: 222 });

      const shape = new RecordShape(
        anyKeyShape,
        new Shape().alter(value => value + 1)
      );
      const asyncShape = new RecordShape(
        anyKeyShape,
        new Shape().alterAsync(value => Promise.resolve(value + 1))
      );

      expect({ ...(await asyncShape.parseAsync(input)) }).toEqual({ ...shape.parse(input) });
    });
  });

  test('preserves unchanged entries that follow a changed entry', () => {
    const shape = new RecordShape(
      anyKeyShape,
      new Shape().alter(value => (value === 'aaa' ? 'xxx' : value))
    );

    expect(shape.parse({ key1: 'aaa', key2: 'bbb', key3: 'ccc' })).toEqual({ key1: 'xxx', key2: 'bbb', key3: 'ccc' });
  });
});
