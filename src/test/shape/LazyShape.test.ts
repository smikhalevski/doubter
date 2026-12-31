import { beforeEach, describe, expect, test, vi } from 'vitest';
import { CODE_TYPE_STRING, ERROR_SHAPE_EXPECTED, MESSAGE_TYPE_STRING } from '../../main/constants.ts';
import type { AnyShape, DeepPartialProtocol } from '../../main/index.ts';
import {
  ArrayShape,
  LazyShape,
  NumberShape,
  ObjectShape,
  Shape,
  StringShape,
  UnionShape,
  ValidationError,
} from '../../main/index.ts';
import { identity } from '../../main/internal/lang.ts';
import { nextNonce, resetNonce } from '../../main/internal/shapes.ts';
import { Type } from '../../main/Type.ts';
import { AsyncMockShape, MockShape, spyOnShape } from './mocks.ts';

describe('LazyShape', () => {
  beforeEach(() => {
    resetNonce();
  });

  test('parses values with the provided shape', () => {
    const providedShape = new MockShape();
    const shape = new LazyShape(() => providedShape, identity);

    expect(shape.isAsync).toBe(false);
    expect(shape.parse('aaa')).toBe('aaa');
    expect(providedShape._apply).toHaveBeenCalledTimes(1);
    expect(providedShape._apply).toHaveBeenNthCalledWith(1, 'aaa', {}, 0);
  });

  test('applies operations to converted value', () => {
    const cbMock = vi.fn(() => [{ code: 'xxx' }]);

    const providedShape = new StringShape().convert(parseFloat);
    const shape = new LazyShape(() => providedShape, identity).check(cbMock);

    expect(shape.try('111')).toEqual({
      ok: false,
      issues: [{ code: 'xxx' }],
    });

    expect(cbMock).toHaveBeenCalledTimes(1);
    expect(cbMock).toHaveBeenNthCalledWith(1, 111, undefined, {});
  });

  test('does not apply operations if the provided shape raises an issue', () => {
    const providedShape = new Shape().check(() => [{ code: 'xxx' }]);
    const shape = new LazyShape(() => providedShape, identity).check(() => [{ code: 'yyy' }]);

    expect(shape.try('aaa', { maxIssues: 1 })).toEqual({
      ok: false,
      issues: [{ code: 'xxx' }],
    });
  });

  test('shape provider is called only once', () => {
    const providedShape = new NumberShape();
    const shapeProviderMock = vi.fn(() => providedShape);

    const shape1: LazyShape<any, any> = new LazyShape(shapeProviderMock, identity);
    const shape2 = shape1.check(() => null);

    expect(shape1.providedShape).toBe(providedShape);
    expect(shape2.providedShape).toBe(providedShape);
    expect(shapeProviderMock).toHaveBeenCalledTimes(1);
  });

  describe('_isAsync', () => {
    test('prevents short circuit', () => {
      const shape: LazyShape<any, any> = new LazyShape(() => shape, identity);

      expect(shape['_isAsync']()).toBe(false);
    });

    test('prevents infinite loop', () => {
      const shape: LazyShape<any, any> = new LazyShape(() => new ObjectShape({ key1: shape }, null), identity);

      expect(shape['_isAsync']()).toBe(false);
    });

    test('returns true if async', () => {
      const shape: LazyShape<any, any> = new LazyShape(
        () => new ObjectShape({ key1: shape.convertAsync(() => Promise.resolve(111)) }, null),
        identity
      );

      expect(shape['_isAsync']()).toBe(true);
    });

    test('nested shapes of a cyclic async shape are async', () => {
      const shape: any = new ObjectShape(
        {
          key1: new ArrayShape([], new LazyShape(() => shape, identity)),
          key2: new AsyncMockShape(),
        },
        null
      );

      expect(shape.isAsync).toBe(true);
      expect(shape.propShapes.key1.isAsync).toBe(true);
    });
  });

  describe('inputs', () => {
    test('prevents short circuit', () => {
      const shape: LazyShape<any, any> = new LazyShape(() => shape, identity);

      expect(shape.inputs).toEqual([]);
    });

    test('prevents infinite loop', () => {
      const shape: LazyShape<any, any> = new LazyShape(() => new ObjectShape({ key1: shape }, null), identity);

      expect(shape.inputs).toEqual([Type.OBJECT]);
    });

    test('returns complete inputs of a lazy shape nested in a cyclic union', () => {
      const lazyShape: AnyShape = new LazyShape(() => shape, identity);
      const shape: AnyShape = new UnionShape([new StringShape(), lazyShape]);

      expect(shape.inputs).toEqual([Type.STRING]);
      expect(lazyShape.inputs).toEqual([Type.STRING]);
    });
  });

  describe('providedShape', () => {
    test('prevents short circuit', () => {
      const shape: LazyShape<any, any> = new LazyShape(() => shape, identity);

      expect(shape.providedShape).toBe(shape);
    });

    test('throws an exception on premature access', () => {
      const shape: LazyShape<any, any> = new LazyShape(() => shape.providedShape, identity);

      expect(() => shape.providedShape).toThrow(new Error(ERROR_SHAPE_EXPECTED));
    });

    test('throws an exception if shape is accessed from the provider', () => {
      const shape: LazyShape<any, any> = new LazyShape(() => shape.check(() => null).providedShape, identity);

      expect(() => shape.providedShape).toThrow(new Error(ERROR_SHAPE_EXPECTED));
    });

    test('an error thrown by the provider is not masked during consequent accesses', () => {
      const shape = new LazyShape(() => {
        throw new Error('expected');
      }, identity);

      expect(() => shape.providedShape).toThrow('expected');
      expect(() => shape.providedShape).toThrow('expected');
    });
  });

  describe('deepPartial', () => {
    test('makes provided shape deep partial', () => {
      const providedShape = new MockShape();

      class DeepPartialAwareMockShape extends MockShape implements DeepPartialProtocol<Shape> {
        deepPartial() {
          return providedShape;
        }
      }

      const shapeProviderMock = vi.fn(() => new DeepPartialAwareMockShape());

      const shape = new LazyShape(shapeProviderMock, identity).deepPartial();

      expect(shapeProviderMock).not.toHaveBeenCalled();

      expect(shape.providedShape).toBe(providedShape);
      expect(shapeProviderMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('circular', () => {
    test('calls the shape provider once', () => {
      const shapeProviderMock = vi.fn(() => new StringShape());

      const shape = new LazyShape(shapeProviderMock, identity);

      expect(shape.circular('aaa').providedShape).toBe(shape.providedShape);
      expect(shapeProviderMock).toHaveBeenCalledTimes(1);
    });

    test('detects circular references if it is called by the shape provider', () => {
      const shape: LazyShape<any, any> = new LazyShape(
        () => new ObjectShape({ key1: shape.circular('circular') }, null),
        identity
      );

      const input: any = {};
      input.key1 = input;

      expect(shape.parse(input)).toEqual({ key1: { key1: 'circular' } });
    });
  });

  describe('cyclic objects', () => {
    test('raises issues', () => {
      const shape: LazyShape<any, any> = new LazyShape(
        () => shape,
        () => {
          throw new ValidationError([{ code: 'xxx' }]);
        }
      );

      expect(shape.try(111)).toEqual({ ok: false, issues: [{ code: 'xxx' }] });
    });

    test('parses immediately recursive lazy shape', () => {
      const shape: LazyShape<any, any> = new LazyShape(() => shape, identity);

      expect(shape.parse(111)).toBe(111);
      expect(shape['_syncSeenInputs']).toEqual([]);
    });

    test('parses cyclic shapes', () => {
      const shape: LazyShape<any, any> = new LazyShape(() => new ObjectShape({ key1: shape }, null), identity);

      const input: any = {};
      input.key1 = input;

      expect(shape.parse(input)).toBe(input);
      expect(shape['_syncSeenInputs']).toEqual([]);
    });

    test('shows issues only for the first input value', () => {
      const shape: LazyShape<any, any> = new LazyShape(
        () => new ObjectShape({ key1: new ObjectShape({ key2: shape }, null), key3: new StringShape() }, null),
        identity
      );

      const input: any = {};
      input.key1 = {};
      input.key1.key2 = input;

      expect(shape.try(input, { maxIssues: 1 })).toEqual({
        ok: false,
        issues: [
          {
            code: CODE_TYPE_STRING,
            message: MESSAGE_TYPE_STRING,
            path: ['key3'],
          },
        ],
      });
    });

    test('clears stack if an error is thrown', () => {
      const shape: LazyShape<any, any> = new LazyShape(
        () =>
          new ObjectShape(
            {
              key1: shape.check(() => {
                throw new Error('expected');
              }),
            },
            null
          ),
        identity
      );

      const input: any = {};
      input.key1 = input;

      expect(() => shape.parse(input)).toThrow('expected');
      expect(shape['_syncSeenInputs']).toEqual([]);
      expect(shape.providedShape.propShapes.key1['_syncSeenInputs']).toEqual([]);
    });

    test('nested parse invocations are separated by nonce', () => {
      const cbMock = vi.fn();

      const shape: LazyShape<any, any> = new LazyShape(
        () =>
          shape
            .convert(value => {
              return value !== 111 ? shape.parse(111) : value;
            })
            .check(cbMock),
        identity
      );

      shape.parse(222);

      expect(nextNonce()).toBe(2);
      expect(cbMock).toHaveBeenCalledTimes(2);
      expect(cbMock).toHaveBeenNthCalledWith(1, 111, undefined, {});
      expect(cbMock).toHaveBeenNthCalledWith(2, 111, undefined, {});
    });

    test('detects circular references after the call stack has overflowed', () => {
      const shape: LazyShape<any, any> = new LazyShape(
        () => new ObjectShape({ key1: shape.optional() }, null),
        () => 'circular'
      );

      let deepInput = {};

      for (let i = 0; i < 100_000; ++i) {
        deepInput = { key1: deepInput };
      }

      expect(() => shape.parse(deepInput)).toThrow(RangeError);

      const input: any = {};
      input.key1 = { key1: input };

      expect(shape.parse(input)).toEqual({ key1: { key1: 'circular' } });
      expect(shape.parse({ key1: {} })).toEqual({ key1: {} });
    });

    test('the input of a nested parse call is not a circular reference', () => {
      const pointerProviderMock = vi.fn(() => 'circular');

      let isNested = false;

      const shape: LazyShape<any, any> = new LazyShape(
        () =>
          new ObjectShape({ key1: new NumberShape() }, null).check(value => {
            if (!isNested) {
              isNested = true;
              shape.parse(value);
            }

            return null;
          }),
        pointerProviderMock
      );

      const input = { key1: 111 };

      expect(shape.parse(input)).toBe(input);
      expect(pointerProviderMock).not.toHaveBeenCalled();
      expect(shape['_syncSeenInputs']).toEqual([]);
    });

    test('detects a primitive that is converted to a value that contains it', () => {
      const shape: LazyShape<any, any> = new LazyShape(
        () => new Shape().convert(value => [value]).to(new ArrayShape([], shape)),
        () => 'circular'
      );

      expect(shape.parse(111)).toEqual(['circular']);
      expect(shape.parse(NaN)).toEqual(['circular']);
    });

    test('detects a circular reference that follows a sibling', () => {
      const shape: any = new LazyShape(
        () => new ObjectShape({ parent: shape.optional(), children: new ArrayShape([], shape) }, null),
        () => 'circular'
      );

      const input: any = { children: [] };
      input.children.push({ children: [] }, { children: [], parent: input });

      expect(shape.parse(input)).toEqual({ children: [{ children: [] }, { children: [], parent: 'circular' }] });
    });

    test('deep partial shape parses cyclic objects', () => {
      const lazyShape: any = new LazyShape(() => shape, identity);
      const shape: any = new ObjectShape({ key1: lazyShape }, null);

      const input: any = {};
      input.key1 = input;

      expect(lazyShape.deepPartial().parse(input)).toBe(input);
    });
  });

  describe('async', () => {
    test('parses values with an underlying shape', async () => {
      const providedShape = new AsyncMockShape();

      const shape = new LazyShape(() => providedShape, identity);

      expect(shape.isAsync).toBe(true);
      await expect(shape.parseAsync('aaa')).resolves.toBe('aaa');
      expect(providedShape._applyAsync).toHaveBeenCalledTimes(1);
      expect(providedShape._applyAsync).toHaveBeenNthCalledWith(1, 'aaa', {}, 0);
    });

    test('clears stack if an error is thrown', async () => {
      const shape: LazyShape<any, any> = new LazyShape(
        () => new ObjectShape({ key1: shape, key2: new AsyncMockShape() }, null),
        identity
      ).check(() => {
        throw new Error('expected');
      });

      const input: any = {};
      input.key1 = input;

      await expect(shape.parseAsync(input)).rejects.toEqual(new Error('expected'));

      expect(shape['_asyncSeenInputsMap'].size).toBe(0);
      expect(shape.providedShape.propShapes.key1['_asyncSeenInputsMap'].size).toBe(0);
    });

    test('parallel parse calls of cyclic shapes are separated by nonce', async () => {
      const shape: LazyShape<any, any> = new LazyShape(
        () => new ObjectShape({ key2: new AsyncMockShape(), key1: shape }, null),
        identity
      );

      const shapeSpy = spyOnShape(shape);

      const input1: any = { key2: 'aaa' };
      input1.key1 = input1;

      const input2: any = { key2: 'bbb' };
      input2.key1 = input2;

      await Promise.all([shape.parseAsync(input1), shape.parseAsync(input2)]);

      expect(shapeSpy._applyAsync).toHaveBeenCalledTimes(4);
      expect(shapeSpy._applyAsync).toHaveBeenNthCalledWith(1, input1, {}, 0);
      expect(shapeSpy._applyAsync).toHaveBeenNthCalledWith(2, input2, {}, 1);
      expect(shapeSpy._applyAsync).toHaveBeenNthCalledWith(3, input1, {}, 0);
      expect(shapeSpy._applyAsync).toHaveBeenNthCalledWith(4, input2, {}, 1);
    });
  });
});
