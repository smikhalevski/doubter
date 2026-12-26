import { beforeEach, describe, expect, test, vi } from 'vitest';
import {
  CODE_TYPE_FUNCTION,
  CODE_TYPE_NUMBER,
  CODE_TYPE_STRING,
  CODE_TYPE_TUPLE,
  MESSAGE_TYPE_NUMBER,
  MESSAGE_TYPE_STRING,
} from '../../main/constants.ts';
import type { AnyShape } from '../../main/index.ts';
import {
  ArrayShape,
  FunctionShape,
  NumberShape,
  ObjectShape,
  Shape,
  StringShape,
  ValidationError,
} from '../../main/index.ts';
import { resetNonce } from '../../main/internal/shapes.ts';
import { Type } from '../../main/Type.ts';
import { AsyncMockShape, MockShape } from './mocks.ts';

describe('FunctionShape', () => {
  let emptyArgsShape: AnyShape;

  beforeEach(() => {
    resetNonce();

    emptyArgsShape = new ArrayShape([], null);
  });

  test('creates a FunctionShape', () => {
    const shape = new FunctionShape(emptyArgsShape, null, null);

    expect(shape.isAsync).toBe(false);
    expect(shape.isStrict).toBe(false);
    expect(shape.isAsyncSignature).toBe(false);
    expect(shape.argsShape).toBe(emptyArgsShape);
    expect(shape.returnShape).toBeNull();
    expect(shape.thisShape).toBeNull();
    expect(shape.inputs).toEqual([Type.FUNCTION]);
  });

  test('does not ensure a function signature by default', () => {
    const input = () => null;

    const shape = new FunctionShape(emptyArgsShape, null, null);

    expect(shape.parse(input)).toBe(input);
  });

  describe('return', () => {
    test('adds a return shape', () => {
      const returnShape = new Shape();

      const shape1 = new FunctionShape(emptyArgsShape, null, null);
      const shape2 = shape1.return(returnShape);

      expect(shape2).not.toBe(shape1);
      expect(shape2.returnShape).toBe(returnShape);
    });

    test('preserves options and strictness', () => {
      const shape = new FunctionShape(emptyArgsShape, null, null, 'aaa').strict().return(new Shape());

      expect(shape.isStrict).toBe(true);
      expect(shape.try(111)).toEqual({ ok: false, issues: [{ code: CODE_TYPE_FUNCTION, input: 111, message: 'aaa' }] });
    });
  });

  describe('this', () => {
    test('adds this value shape', () => {
      const thisShape = new Shape();

      const shape1 = new FunctionShape(emptyArgsShape, null, null);
      const shape2 = shape1.this(thisShape);

      expect(shape2).not.toBe(shape1);
      expect(shape2.thisShape).toBe(thisShape);
    });

    test('preserves options and strictness', () => {
      const shape = new FunctionShape(emptyArgsShape, null, null, 'aaa').strict().this(new Shape());

      expect(shape.isStrict).toBe(true);
      expect(shape.try(111)).toEqual({ ok: false, issues: [{ code: CODE_TYPE_FUNCTION, input: 111, message: 'aaa' }] });
    });
  });

  describe('isAsyncSignature', () => {
    test('returns false if no argument shapes are async', () => {
      const argsShape = new ArrayShape([new MockShape()], null);

      expect(new FunctionShape(argsShape, null, null).isAsyncSignature).toBe(false);
    });

    test('returns true if any of the arguments is async', () => {
      const argsShape = new ArrayShape([new AsyncMockShape()], null);

      expect(new FunctionShape(argsShape, null, null).isAsyncSignature).toBe(true);
    });

    test('returns true if return shape is async', () => {
      expect(new FunctionShape(emptyArgsShape, new AsyncMockShape(), null).isAsyncSignature).toBe(true);
    });

    test('returns true if this shape is async', () => {
      expect(new FunctionShape(emptyArgsShape, null, new AsyncMockShape()).isAsyncSignature).toBe(true);
    });
  });

  describe('strict', () => {
    test('marks shape is strict', () => {
      const shape = new FunctionShape(emptyArgsShape, null, null);

      expect(shape.isStrict).toBe(false);
      expect(shape.strict().isStrict).toBe(true);
    });

    test('sets options', () => {
      const cbMock = vi.fn();

      new FunctionShape(emptyArgsShape.check(cbMock), null, null).strict({ maxIssues: 1 }).ensure(() => null)();

      expect(cbMock).toHaveBeenCalledTimes(1);
      expect(cbMock).toHaveBeenNthCalledWith(1, [], undefined, { maxIssues: 1 });
    });

    test('ensures a function signature', () => {
      const input = () => null;
      const output = new FunctionShape(emptyArgsShape, null, null).strict().parse(input);

      expect(output).not.toBe(input);

      expect(() => output('aaa')).toThrow(
        new ValidationError([
          {
            code: CODE_TYPE_TUPLE,
            path: ['arguments'],
            input: ['aaa'],
            message: 'Must be a tuple of length 0',
            param: 0,
            meta: undefined,
          },
        ])
      );
    });
  });

  describe('ensure', () => {
    test('handles a function with 0 arguments', () => {
      const fnMock = vi.fn();
      const shape = new FunctionShape(emptyArgsShape, null, null);

      shape.ensure(fnMock)();

      expect(fnMock).toHaveBeenCalledTimes(1);
      expect(fnMock).toHaveBeenNthCalledWith(1);
    });

    test('handles a function with 1 argument', () => {
      const fnMock = vi.fn();

      const argShape = new MockShape();
      const shape = new FunctionShape(new ArrayShape([argShape], null), null, null);

      shape.ensure(fnMock)('aaa');

      expect(fnMock).toHaveBeenCalledTimes(1);
      expect(fnMock).toHaveBeenNthCalledWith(1, 'aaa');

      expect(argShape._apply).toHaveBeenCalledTimes(1);
      expect(argShape._apply).toHaveBeenNthCalledWith(1, 'aaa', {}, 0);
    });

    test('raises an issue if this is invalid', () => {
      const shape = new FunctionShape(
        new ArrayShape([], null),
        null,
        new ObjectShape({ key1: new StringShape() }, null)
      );

      expect(() => shape.ensure(() => null).call({ key1: 111 } as any)).toThrow(
        new ValidationError([
          {
            code: CODE_TYPE_STRING,
            path: ['this', 'key1'],
            input: 111,
            message: MESSAGE_TYPE_STRING,
            param: undefined,
            meta: undefined,
          },
        ])
      );
    });

    test('raises an issue if an argument is invalid when maxIssues is 1', () => {
      const shape = new FunctionShape(new ArrayShape([new StringShape(), new NumberShape()], null), null, null);

      expect(() => shape.ensure(() => null, { maxIssues: 1 }).call(undefined, 111, 'aaa')).toThrow(
        new ValidationError([
          {
            code: CODE_TYPE_STRING,
            path: ['arguments', 0],
            input: 111,
            message: MESSAGE_TYPE_STRING,
            param: undefined,
            meta: undefined,
          },
        ])
      );
    });

    test('raises the maximum number of issues', () => {
      const argsShape = new ArrayShape([], null)
        .check(() => [{ code: 'xxx' }])
        .check(() => [{ code: 'yyy' }])
        .check(() => [{ code: 'zzz' }]);

      const shape = new FunctionShape(argsShape, null, null);

      expect(() => shape.ensure(() => null, { maxIssues: 2 })()).toThrow(
        new ValidationError([
          { code: 'xxx', path: ['arguments'] },
          { code: 'yyy', path: ['arguments'] },
        ])
      );
    });

    test('raises issues if arguments are invalid', () => {
      const shape = new FunctionShape(new ArrayShape([new StringShape(), new NumberShape()], null), null, null);

      expect(() => shape.ensure(() => null).call(undefined, 111, 'aaa')).toThrow(
        new ValidationError([
          {
            code: CODE_TYPE_STRING,
            path: ['arguments', 0],
            input: 111,
            message: MESSAGE_TYPE_STRING,
            param: undefined,
            meta: undefined,
          },
          {
            code: CODE_TYPE_NUMBER,
            path: ['arguments', 1],
            input: 'aaa',
            message: MESSAGE_TYPE_NUMBER,
            param: undefined,
            meta: undefined,
          },
        ])
      );
    });

    test('raises an issue if a return value is invalid', () => {
      const shape = new FunctionShape(emptyArgsShape, new StringShape(), null);

      expect(() => shape.ensure(() => 111 as any)()).toThrow(
        new ValidationError([
          {
            code: CODE_TYPE_STRING,
            path: ['return'],
            input: 111,
            message: MESSAGE_TYPE_STRING,
            param: undefined,
            meta: undefined,
          },
        ])
      );
    });
  });

  describe('ensureAsync', () => {
    test('handles a function with 0 arguments', async () => {
      const fnMock = vi.fn();
      const shape = new FunctionShape(emptyArgsShape, null, null);

      await shape.ensureAsync(fnMock)();

      expect(fnMock).toHaveBeenCalledTimes(1);
      expect(fnMock).toHaveBeenNthCalledWith(1);
    });

    test('handles a function with 1 argument', async () => {
      const fnMock = vi.fn();

      const argShape = new MockShape();
      const shape = new FunctionShape(new ArrayShape([argShape], null), null, null);

      await shape.ensureAsync(fnMock)('aaa');

      expect(fnMock).toHaveBeenCalledTimes(1);
      expect(fnMock).toHaveBeenNthCalledWith(1, 'aaa');

      expect(argShape._apply).toHaveBeenCalledTimes(1);
      expect(argShape._apply).toHaveBeenNthCalledWith(1, 'aaa', {}, 0);
    });

    test('raises an issue if this is invalid', async () => {
      const shape = new FunctionShape(
        new ArrayShape([], null),
        null,
        new ObjectShape({ key1: new StringShape() }, null)
      );

      await expect(shape.ensureAsync(() => null).call({ key1: 111 } as any)).rejects.toEqual(
        new ValidationError([
          {
            code: CODE_TYPE_STRING,
            path: ['this', 'key1'],
            input: 111,
            message: MESSAGE_TYPE_STRING,
            param: undefined,
            meta: undefined,
          },
        ])
      );
    });

    test('raises an issue if an argument is invalid when maxIssues is 1', async () => {
      const shape = new FunctionShape(new ArrayShape([new StringShape(), new NumberShape()], null), null, null);

      await expect(shape.ensureAsync(() => null, { maxIssues: 1 }).call(undefined, 111, 'aaa')).rejects.toEqual(
        new ValidationError([
          {
            code: CODE_TYPE_STRING,
            path: ['arguments', 0],
            input: 111,
            message: MESSAGE_TYPE_STRING,
            param: undefined,
            meta: undefined,
          },
        ])
      );
    });

    test('raises the maximum number of issues', async () => {
      const argsShape = new ArrayShape([], null)
        .check(() => [{ code: 'xxx' }])
        .check(() => [{ code: 'yyy' }])
        .check(() => [{ code: 'zzz' }]);

      const shape = new FunctionShape(argsShape, null, null);

      await expect(shape.ensureAsync(() => null, { maxIssues: 2 })()).rejects.toEqual(
        new ValidationError([
          { code: 'xxx', path: ['arguments'] },
          { code: 'yyy', path: ['arguments'] },
        ])
      );
    });

    test('raises issues if arguments are invalid', async () => {
      const shape = new FunctionShape(new ArrayShape([new StringShape(), new NumberShape()], null), null, null);

      await expect(shape.ensureAsync(() => null).call(undefined, 111, 'aaa')).rejects.toEqual(
        new ValidationError([
          {
            code: CODE_TYPE_STRING,
            path: ['arguments', 0],
            input: 111,
            message: MESSAGE_TYPE_STRING,
            param: undefined,
            meta: undefined,
          },
          {
            code: CODE_TYPE_NUMBER,
            path: ['arguments', 1],
            input: 'aaa',
            message: MESSAGE_TYPE_NUMBER,
            param: undefined,
            meta: undefined,
          },
        ])
      );
    });

    test('raises an issue if a return value is invalid', async () => {
      const shape = new FunctionShape(emptyArgsShape, new StringShape(), null);

      await expect(shape.ensureAsync(() => 111 as any)()).rejects.toEqual(
        new ValidationError([
          {
            code: CODE_TYPE_STRING,
            path: ['return'],
            input: 111,
            message: MESSAGE_TYPE_STRING,
            param: undefined,
            meta: undefined,
          },
        ])
      );
    });

    test('applies the return shape to the value with which the returned promise is fulfilled', async () => {
      const shape = new FunctionShape(emptyArgsShape, new StringShape(), null);

      await expect(shape.ensureAsync(() => Promise.resolve('aaa'))()).resolves.toBe('aaa');
      await expect(shape.ensureAsync((): any => Promise.resolve(111))()).rejects.toMatchObject({
        issues: [{ code: CODE_TYPE_STRING, path: ['return'], input: 111, message: MESSAGE_TYPE_STRING }],
      });
    });

    test('applies the return shape if arguments are async', async () => {
      const shape = new FunctionShape(new ArrayShape([new AsyncMockShape()], null), new StringShape(), null);

      await expect(shape.ensureAsync(arg => arg)('aaa')).resolves.toBe('aaa');
    });
  });

  describe('async', () => {
    test('invokes async check', async () => {
      const checkMock = vi.fn(() => Promise.resolve([{ code: 'xxx' }]));

      const shape = new FunctionShape(emptyArgsShape, new StringShape(), null).checkAsync(checkMock);

      expect(shape.isAsync).toBe(true);

      await expect(shape.tryAsync(() => undefined)).resolves.toEqual({
        ok: false,
        issues: [{ code: 'xxx' }],
      });
    });
  });
});
