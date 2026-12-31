import { describe, expect, test, vi } from 'vitest';
import { CODE_TYPE_ENUM } from '../../main/constants.ts';
import type { Err } from '../../main/index.ts';
import { EnumShape } from '../../main/index.ts';
import { getEnumValues } from '../../main/shape/EnumShape.ts';
import { Type } from '../../main/Type.ts';

enum NumberMockEnum {
  AAA,
  BBB,
}

enum StringMockEnum {
  AAA = 'aaa',
  BBB = 'bbb',
}

describe('EnumShape', () => {
  test('creates an EnumShape from an array', () => {
    const shape = new EnumShape(['aaa', 'bbb']);

    expect(shape.inputs).toEqual(['aaa', 'bbb']);
  });

  test('an empty enum has empty inputs', () => {
    const shape = new EnumShape([]);

    expect(shape.inputs).toEqual([]);
  });

  test('creates an enum shape from a native numeric enum', () => {
    const shape = new EnumShape(NumberMockEnum);

    expect(shape.inputs).toEqual([NumberMockEnum.AAA, NumberMockEnum.BBB]);
  });

  test('creates an enum shape from a native string enum', () => {
    expect(new EnumShape(StringMockEnum).inputs).toEqual([StringMockEnum.AAA, StringMockEnum.BBB]);
  });

  test('creates an enum shape from a native heterogeneous enum', () => {
    enum MockEnum {
      AAA,
      BBB = 'bbb',
    }

    const shape = new EnumShape(MockEnum);

    expect(shape.inputs).toEqual([MockEnum.AAA, MockEnum.BBB]);
    expect(shape.try('AAA').ok).toBe(false);
    expect(shape.coerce().parse('AAA')).toBe(MockEnum.AAA);
  });

  test('creates an enum shape from a mapping object', () => {
    const source = {
      AAA: 'aaa',
      BBB: 'bbb',
    };

    expect(new EnumShape(source).inputs).toEqual([source.AAA, source.BBB]);
  });

  test('raises an issue if an input is not one of the numeric enum values', () => {
    expect(new EnumShape(NumberMockEnum).try(2)).toEqual({
      ok: false,
      issues: [
        {
          code: CODE_TYPE_ENUM,
          input: 2,
          param: [NumberMockEnum.AAA, NumberMockEnum.BBB],
          message: 'Must be equal to one of: 0, 1',
        },
      ],
    });
  });

  test('raises an issue when an input is the key of the numeric enum', () => {
    expect(new EnumShape(NumberMockEnum).try('AAA')).toEqual({
      ok: false,
      issues: [
        {
          code: CODE_TYPE_ENUM,
          input: 'AAA',
          param: [NumberMockEnum.AAA, NumberMockEnum.BBB],
          message: 'Must be equal to one of: 0, 1',
        },
      ],
    });
  });

  test('raises an issue when an input is not among the string enum values', () => {
    expect(new EnumShape(StringMockEnum).try('ccc')).toEqual({
      ok: false,
      issues: [
        {
          code: CODE_TYPE_ENUM,
          input: 'ccc',
          param: [StringMockEnum.AAA, StringMockEnum.BBB],
          message: 'Must be equal to one of: "aaa", "bbb"',
        },
      ],
    });
  });

  test('parses the string enum value', () => {
    expect(new EnumShape(StringMockEnum).parse(StringMockEnum.AAA)).toBe(StringMockEnum.AAA);
  });

  test('parses a value from the array', () => {
    expect(new EnumShape(['aaa', 'bbb']).parse('aaa')).toBe('aaa');
  });

  test('raises an issue when an input is not one of values from the array', () => {
    expect(new EnumShape(['aaa', 'bbb']).try('ccc')).toEqual({
      ok: false,
      issues: [
        { code: CODE_TYPE_ENUM, input: 'ccc', param: ['aaa', 'bbb'], message: 'Must be equal to one of: "aaa", "bbb"' },
      ],
    });
  });

  test('raises an issue that has the message with an array', () => {
    const result = new EnumShape([[1]]).try('aaa') as Err;

    expect(result.issues[0].message).toBe('Must be equal to one of: [1]');
  });

  test('considers NaN values equal', () => {
    expect(new EnumShape([NaN]).parse(NaN)).toBe(NaN);
  });

  test('applies operations', () => {
    const shape = new EnumShape(['aaa', 'bbb']).check(() => [{ code: 'xxx' }]);

    expect(shape.try('aaa')).toEqual({
      ok: false,
      issues: [{ code: 'xxx' }],
    });
  });

  test('renders the default message once', () => {
    const nameMock = vi.fn(() => 'aaa');

    const shape = new EnumShape(['bbb', Object.defineProperty(() => undefined, 'name', { get: nameMock })]);

    expect(shape.try(111).ok).toBe(false);
    expect(shape.try(222).ok).toBe(false);
    expect(nameMock).toHaveBeenCalledTimes(1);
  });

  test('the default message shows the current state of an object', () => {
    const value = { key1: 111 };
    const shape = new EnumShape(['aaa', value]);

    expect(shape.try('bbb')).toEqual({
      ok: false,
      issues: [
        {
          code: CODE_TYPE_ENUM,
          input: 'bbb',
          message: 'Must be equal to one of: "aaa", { key1: 111 }',
          param: ['aaa', value],
        },
      ],
    });

    value.key1 = 222;

    expect(shape.try('bbb')).toEqual({
      ok: false,
      issues: [
        {
          code: CODE_TYPE_ENUM,
          input: 'bbb',
          message: 'Must be equal to one of: "aaa", { key1: 222 }',
          param: ['aaa', value],
        },
      ],
    });
  });

  test('changes of the source array do not affect the shape', () => {
    const source = ['aaa', 'bbb'];
    const shape = new EnumShape(source);

    source.push('ccc');

    expect(shape.values).toEqual(['aaa', 'bbb']);
    expect(shape.inputs).toEqual(['aaa', 'bbb']);
    expect(shape.parseOrDefault('ccc')).toBe(undefined);
    expect(shape.try('ccc')).toEqual({
      ok: false,
      issues: [
        {
          code: CODE_TYPE_ENUM,
          input: 'ccc',
          message: 'Must be equal to one of: "aaa", "bbb"',
          param: ['aaa', 'bbb'],
        },
      ],
    });
  });

  describe('coerce', () => {
    test('detects types coercible to numeric enum value', () => {
      expect(new EnumShape(NumberMockEnum).coerce().inputs).toEqual([
        Type.ARRAY,
        Type.OBJECT,
        Type.NUMBER,
        Type.STRING,
        Type.BOOLEAN,
        Type.BIGINT,
        Type.DATE,
        null,
        undefined,
      ]);
    });

    test('detects types coercible to const object', () => {
      const AAA = {};
      const BBB = {};

      expect(new EnumShape({ AAA, BBB }).coerce().inputs).toEqual([AAA, BBB, 'AAA', 'BBB', Type.ARRAY]);
    });

    test('detects types coercible to a value in an array', () => {
      const AAA = {};
      const BBB = {};

      expect(new EnumShape([AAA, BBB]).coerce().inputs).toEqual([AAA, BBB, Type.ARRAY]);
      expect(new EnumShape(['aaa', 'bbb']).coerce().inputs).toEqual([
        Type.ARRAY,
        Type.OBJECT,
        Type.STRING,
        Type.NUMBER,
        Type.BOOLEAN,
        Type.BIGINT,
        Type.DATE,
        null,
        undefined,
      ]);
    });

    test('coerces the key of a const object', () => {
      const shape = new EnumShape({
        AAA: 'aaa',
        BBB: 'bbb',
      } as const).coerce();

      expect(shape.parse('AAA')).toEqual('aaa');
      expect(shape.parse(['AAA'])).toEqual('aaa');
      expect(shape.parse(new String('AAA'))).toEqual('aaa');
      expect(shape.parse([new String('AAA')])).toEqual('aaa');

      expect(shape.parse(['aaa'])).toEqual('aaa');
      expect(shape.parse(new String('aaa'))).toEqual('aaa');
      expect(shape.parse([new String('aaa')])).toEqual('aaa');
    });

    test('coerces to a value from an array', () => {
      const shape = new EnumShape([111, 222]).coerce();

      expect(shape.parse([111])).toBe(111);
    });

    test('unwraps only an outer array', () => {
      expect(new EnumShape([111, 222]).coerce().try([[111]]).ok).toBe(false);
      expect(new EnumShape({ AAA: 'aaa' }).coerce().try([['aaa']]).ok).toBe(false);
      expect(new EnumShape({ AAA: 'aaa' }).coerce().try([['AAA']]).ok).toBe(false);
    });

    test('coerces the input once if values have the same type', () => {
      const input = new String('333');
      const valueOfMock = (input.valueOf = vi.fn(() => '333'));

      expect(new EnumShape([111, 222, 333]).coerce().parse(input)).toBe(333);
      expect(valueOfMock).toHaveBeenCalledTimes(1);

      expect(new EnumShape([111, NaN]).coerce().parse(new Number(NaN))).toBe(NaN);
      expect(new EnumShape([111, 222]).coerce().try('333').ok).toBe(false);
      expect(new EnumShape([111, 222]).coerce().try('aaa').ok).toBe(false);
    });

    test('coerces to the first suitable value if values have different types', () => {
      const shape = new EnumShape([111, 'aaa', true, '222', 222]).coerce();

      expect(shape.parse('111')).toBe(111);
      expect(shape.parse(new String('aaa'))).toBe('aaa');
      expect(shape.parse('true')).toBe(true);
      expect(shape.parse(BigInt(222))).toBe('222');
      expect(shape.try('bbb').ok).toBe(false);
    });

    test('coerces to dates and wrapped primitive values', () => {
      const value1 = new Date(111);
      const value2 = new Date(222);
      const value3 = new String('aaa');

      const shape = new EnumShape([value1, value2, value3]).coerce();

      expect(shape.parse(222)).toBe(value2);
      expect(shape.parse('aaa')).toBe(value3);
      expect(shape.try(333).ok).toBe(false);
    });

    test('coerces only keys of a numeric enum', () => {
      const shape = new EnumShape(NumberMockEnum).coerce();

      expect(shape.parse('AAA')).toBe(NumberMockEnum.AAA);
      expect(shape.parse('1')).toBe(NumberMockEnum.BBB);
    });
  });
});

describe('getEnumValues', () => {
  test('removes aliases from numerical enums', () => {
    expect(getEnumValues(NumberMockEnum)).toEqual([0, 1]);
  });

  test('removes aliases from enum-like objects', () => {
    const source = {
      0: 'AAA',
      1: 'BBB',
      AAA: 0,
      BBB: 1,
    };

    expect(getEnumValues(source)).toEqual([0, 1]);
  });

  test('removes aliases of numeric values from a heterogeneous enum', () => {
    enum MockEnum {
      AAA,
      BBB = 'bbb',
      CCC = -1.5,
    }

    expect(getEnumValues(MockEnum)).toEqual([0, 'bbb', -1.5]);
  });

  test('preserves keys that are not aliases', () => {
    expect(getEnumValues({ 0: 'AAA', AAA: 1 })).toEqual(['AAA', 1]);
    expect(getEnumValues({ 0: 'AAA', AAA: '0' })).toEqual(['AAA', '0']);
    expect(getEnumValues({ '00': 'AAA', AAA: 0 })).toEqual(['AAA', 0]);
    expect(getEnumValues({ AAA: 'BBB', BBB: 'AAA' })).toEqual(['BBB', 'AAA']);
  });

  test('returns unique values of a numeric enum that has several keys for the same value', () => {
    enum MockEnum {
      AAA = 1,
      BBB = 1,
    }

    expect(getEnumValues(MockEnum)).toEqual([1]);
  });
});
