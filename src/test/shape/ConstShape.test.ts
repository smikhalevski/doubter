import { describe, expect, test, vi } from 'vitest';
import { CODE_TYPE_CONST } from '../../main/constants.ts';
import { ConstShape } from '../../main/index.ts';

describe('ConstShape', () => {
  test('parses exact value', () => {
    const shape = new ConstShape('aaa');

    expect(shape.value).toBe('aaa');
    expect(shape.parse('aaa'));
    expect(shape.inputs).toEqual(['aaa']);
  });

  test('supports NaN', () => {
    expect(new ConstShape(NaN).parse(NaN)).toBe(NaN);
  });

  test('raises an issue if an input does not equal to the value', () => {
    expect(new ConstShape('aaa').try('bbb')).toEqual({
      ok: false,
      issues: [{ code: CODE_TYPE_CONST, input: 'bbb', message: 'Must be equal to "aaa"', param: 'aaa' }],
    });
  });

  test('applies operations', () => {
    const shape = new ConstShape('aaa').check(() => [{ code: 'xxx' }]);

    expect(shape.try('aaa')).toEqual({
      ok: false,
      issues: [{ code: 'xxx' }],
    });
  });

  test('renders the default message once', () => {
    const nameMock = vi.fn(() => 'aaa');

    const shape = new ConstShape(Object.defineProperty(() => undefined, 'name', { get: nameMock }));

    expect(shape.try(111).ok).toBe(false);
    expect(shape.try(222).ok).toBe(false);
    expect(nameMock).toHaveBeenCalledTimes(1);
  });

  test('the default message shows the current state of an object', () => {
    const value = { key1: 111 };
    const shape = new ConstShape(value);

    expect(shape.try('aaa')).toEqual({
      ok: false,
      issues: [{ code: CODE_TYPE_CONST, input: 'aaa', message: 'Must be equal to { key1: 111 }', param: value }],
    });

    value.key1 = 222;

    expect(shape.try('aaa')).toEqual({
      ok: false,
      issues: [{ code: CODE_TYPE_CONST, input: 'aaa', message: 'Must be equal to { key1: 222 }', param: value }],
    });
  });

  describe('coerce', () => {
    test('coerces an input', () => {
      expect(new ConstShape('111').coerce().parse(111)).toBe('111');
      expect(new ConstShape('111').coerce().parse(new Number(111))).toBe('111');
      expect(new ConstShape('111').coerce().parse([new Number(111)])).toBe('111');
      expect(new ConstShape(1).coerce().parse(true)).toBe(1);
    });

    test('accepts a string that is coerced to a boolean', () => {
      const shape = new ConstShape(true).coerce();

      expect(shape.accepts('TRUE')).toBe(true);
      expect(shape.parse('TRUE')).toBe(true);
    });

    test('raises an issue if coercion fails', () => {
      expect(new ConstShape(111).coerce().try('aaa')).toEqual({
        ok: false,
        issues: [{ code: CODE_TYPE_CONST, input: 'aaa', message: 'Must be equal to 111', param: 111 }],
      });
    });
  });
});
