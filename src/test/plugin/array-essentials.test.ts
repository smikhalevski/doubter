import { describe, expect, test, vi } from 'vitest';
import { CODE_ARRAY_INCLUDES, CODE_ARRAY_MAX, CODE_ARRAY_MIN, MESSAGE_ARRAY_INCLUDES } from '../../main/constants.ts';
import { ArrayShape, ConstShape, ObjectShape, Shape, StringShape } from '../../main/index.ts';

describe('length', () => {
  test('checks length', () => {
    const shape = new ArrayShape([], new Shape()).length(2);

    expect(shape.try([111, 222])).toEqual({ ok: true, value: [111, 222] });
    expect(shape.try([111])).toEqual({ ok: false, issues: expect.any(Array) });
    expect(shape.try([111, 222, 333])).toEqual({ ok: false, issues: expect.any(Array) });
  });
});

describe('min', () => {
  test('checks min length', () => {
    const shape = new ArrayShape([], new Shape()).min(2);

    expect(shape.try([111, 222])).toEqual({ ok: true, value: [111, 222] });
    expect(shape.try([111])).toEqual({
      ok: false,
      issues: [{ code: CODE_ARRAY_MIN, input: [111], message: 'Must have the minimum length of 2', param: 2 }],
    });
  });
});

describe('max', () => {
  test('checks max length', () => {
    const shape = new ArrayShape([], new Shape()).max(2);

    expect(shape.try([111, 222])).toEqual({ ok: true, value: [111, 222] });
    expect(shape.try([111, 222, 333])).toEqual({
      ok: false,
      issues: [
        { code: CODE_ARRAY_MAX, input: [111, 222, 333], message: 'Must have the maximum length of 2', param: 2 },
      ],
    });
  });
});

describe('nonEmpty', () => {
  test('checks min length', () => {
    const shape = new ArrayShape([], new Shape()).nonEmpty();

    expect(shape.try([111])).toEqual({ ok: true, value: [111] });
    expect(shape.try([])).toEqual({
      ok: false,
      issues: [{ code: CODE_ARRAY_MIN, input: [], message: 'Must have the minimum length of 1', param: 1 }],
    });
  });
});

describe('includes', () => {
  test('checks that an array includes a literal value', () => {
    const shape = new ArrayShape([], new Shape()).includes(111);

    expect(shape.try([111])).toEqual({ ok: true, value: [111] });
    expect(shape.try([222])).toEqual({
      ok: false,
      issues: [{ code: CODE_ARRAY_INCLUDES, input: [222], message: MESSAGE_ARRAY_INCLUDES, param: 111 }],
    });
  });

  test('checks that an array includes an element that conforms the shape', () => {
    const shape = new ArrayShape([], new Shape()).includes(new ConstShape(111));

    expect(shape.isAsync).toBe(false);
    expect(shape.try([111])).toEqual({ ok: true, value: [111] });
    expect(shape.try([222])).toEqual({
      ok: false,
      issues: [
        {
          code: CODE_ARRAY_INCLUDES,
          input: [222],
          message: MESSAGE_ARRAY_INCLUDES,
          param: expect.any(ConstShape),
        },
      ],
    });
  });

  test('checks that an array includes an element that is changed by the shape', () => {
    const shape = new ArrayShape([], new Shape()).includes(new StringShape().convert(() => undefined));

    expect(shape.parse([111, 'aaa'])).toEqual([111, 'aaa']);
    expect(shape.try([111, 222]).ok).toBe(false);
  });

  test('stops at the first issue of an element', () => {
    const cbMock = vi.fn(() => true);
    const elementShape = new ObjectShape({ key1: new StringShape(), key2: new Shape().refine(cbMock) }, null);
    const shape = new ArrayShape([], new Shape()).includes(elementShape);

    expect(shape.try([{ key1: 111 }, { key1: 222 }]).ok).toBe(false);
    expect(cbMock).not.toHaveBeenCalled();

    expect(shape.try([{ key1: 111 }, { key1: 'aaa' }]).ok).toBe(true);
    expect(cbMock).toHaveBeenCalledTimes(1);
  });

  test('checks that an array includes an element that conforms the async shape', async () => {
    const shape = new ArrayShape([], new Shape()).includes(new ConstShape(222).checkAsync(() => Promise.resolve()));

    expect(shape.isAsync).toBe(true);

    await expect(shape.tryAsync([111, 222, 333])).resolves.toEqual({ ok: true, value: [111, 222, 333] });
    await expect(shape.tryAsync([111, 333])).resolves.toEqual({
      ok: false,
      issues: [
        {
          code: CODE_ARRAY_INCLUDES,
          input: [111, 333],
          message: MESSAGE_ARRAY_INCLUDES,
          param: expect.any(ConstShape),
        },
      ],
    });
  });

  test('passes options to the async shape', async () => {
    const cbMock = vi.fn(() => Promise.resolve(true));
    const options = { context: 111 };

    await new ArrayShape([], new Shape()).includes(new Shape().refineAsync(cbMock)).parseAsync([222], options);

    expect(cbMock).toHaveBeenCalledTimes(1);
    expect(cbMock).toHaveBeenNthCalledWith(1, 222, undefined, options);
  });
});
