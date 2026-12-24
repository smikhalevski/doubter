import { describe, expect, test } from 'vitest';
import { BooleanShape, DateShape, UnionShape, ValidationError } from '../../main/index.js';
import { dateCoercibleInputs } from '../../main/coerce/date.js';
import { CODE_TYPE_DATE, MESSAGE_TYPE_DATE } from '../../main/constants.js';
import { Type } from '../../main/Type.js';

describe('DateShape', () => {
  test('creates a DateShape', () => {
    const shape = new DateShape();

    expect(shape.isAsync).toBe(false);
    expect(shape.inputs).toEqual([Type.DATE]);
  });

  test('parses date values', () => {
    const input = new Date();

    expect(new DateShape().parse(input)).toBe(input);
  });

  test('raises an issue if an input is not a Date instance', () => {
    expect(new DateShape().try('aaa')).toEqual({
      ok: false,
      issues: [{ code: CODE_TYPE_DATE, input: 'aaa', message: MESSAGE_TYPE_DATE }],
    });
  });

  test('overrides a message for a type issue', () => {
    expect(new DateShape({ message: 'aaa', meta: 'bbb' }).try(111)).toEqual({
      ok: false,
      issues: [{ code: CODE_TYPE_DATE, input: 111, message: 'aaa', meta: 'bbb' }],
    });
  });

  describe('coerce', () => {
    test('extends shape inputs', () => {
      expect(new DateShape().coerce().inputs).toBe(dateCoercibleInputs);
    });

    test('coerces an input', () => {
      expect(new DateShape().coerce().parse(111)).toEqual(new Date(111));
      expect(new DateShape().coerce().parse(new Number(111))).toEqual(new Date(111));
      expect(new DateShape().coerce().parse([new Number(111)])).toEqual(new Date(111));
      expect(new DateShape().coerce().parse('2020-02-02')).toEqual(new Date('2020-02-02'));
    });

    test('raises an issue if coercion fails', () => {
      expect(new DateShape().coerce().try('aaa')).toEqual({
        ok: false,
        issues: [{ code: CODE_TYPE_DATE, input: 'aaa', message: MESSAGE_TYPE_DATE }],
      });
    });

    test('coerces a wrapper object inside a union', () => {
      const shape = new UnionShape([new DateShape().coerce(), new BooleanShape()]);

      expect(shape.parse(new Number(111))).toEqual(new Date(111));
    });
  });

  test('raises an issue for an invalid date', () => {
    expect(() => new DateShape().parse(new Date(NaN))).toThrow(ValidationError);
  });

  test('raises an issue if an input has the prototype of a date, but it is not a date', () => {
    const input = Object.create(Date.prototype);

    expect(new DateShape().try(input)).toEqual({
      ok: false,
      issues: [{ code: CODE_TYPE_DATE, input, message: MESSAGE_TYPE_DATE }],
    });
  });
});
