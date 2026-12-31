import { describe, expect, test } from 'vitest';
import { CODE_TYPE_UNION, MESSAGE_TYPE_UNION } from '../../main/constants.ts';
import type { AnyShape } from '../../main/index.ts';
import {
  ArrayShape,
  BooleanShape,
  ConstShape,
  DateShape,
  EnumShape,
  IntersectionShape,
  NeverShape,
  NumberShape,
  ObjectShape,
  ReadonlyShape,
  Shape,
  StringShape,
  UnionShape,
} from '../../main/index.ts';
import { createDiscriminatorLookup, createLookup, getDiscriminator } from '../../main/shape/UnionShape.ts';
import { Type } from '../../main/Type.ts';
import { AsyncMockShape, MockShape, spyOnShape } from './mocks.ts';

describe('UnionShape', () => {
  test('distributes buckets by inputs', () => {
    const shape1 = spyOnShape(new NumberShape());
    const shape2 = spyOnShape(new StringShape());
    const shape3 = spyOnShape(new BooleanShape());

    const shape = new UnionShape([shape1, shape2, shape3]);

    expect(shape.inputs).toEqual([Type.NUMBER, Type.STRING, Type.BOOLEAN]);
    expect(shape.parse('aaa')).toBe('aaa');
    expect(shape1._apply).not.toHaveBeenCalled();
    expect(shape2._apply).toHaveBeenCalledTimes(1);
    expect(shape3._apply).not.toHaveBeenCalled();
  });

  test('parses nested unions', () => {
    const shape1 = spyOnShape(new NumberShape());
    const shape2 = spyOnShape(new StringShape());
    const shape3 = spyOnShape(new BooleanShape());

    const unionShape1 = spyOnShape(new UnionShape([shape2, shape3]).check(() => null));
    const unionShape2 = spyOnShape(new UnionShape([shape1, unionShape1]));

    expect(unionShape2.parse('aaa')).toBe('aaa');
    expect(shape1._apply).not.toHaveBeenCalled();
    expect(shape2._apply).toHaveBeenCalledTimes(1);
    expect(shape3._apply).not.toHaveBeenCalled();
    expect(unionShape1._apply).toHaveBeenCalledTimes(1);
  });

  test('parses a discriminated union', () => {
    const shape = new UnionShape([
      new ObjectShape({ type: new ConstShape('aaa') }, null),
      new ObjectShape({ type: new ConstShape('bbb') }, null),
    ]);

    expect(shape.parse({ type: 'bbb' })).toEqual({ type: 'bbb' });
  });

  test('returns the result of the first shape that returned ok', () => {
    const shape1 = new MockShape().check(() => [{ code: 'xxx' }]);
    const shape2 = new MockShape();
    const shape3 = new MockShape();

    const shape = new UnionShape([shape1, shape2, shape3]);

    expect(shape.parse('aaa')).toBe('aaa');
    expect(shape1._apply).toHaveBeenCalledTimes(1);
    expect(shape2._apply).toHaveBeenCalledTimes(1);
    expect(shape3._apply).not.toHaveBeenCalled();
  });

  test('raises union issue if no shapes returned ok', () => {
    const shape1 = new Shape().check(() => [{ code: 'xxx' }]);
    const shape2 = new Shape().check(() => [{ code: 'yyy' }]);

    const shape = new UnionShape([shape1, shape2]);

    expect(shape.try('aaa')).toEqual({
      ok: false,
      issues: [
        {
          code: CODE_TYPE_UNION,
          input: 'aaa',
          message: MESSAGE_TYPE_UNION,
          param: {
            inputs: [Type.UNKNOWN],
            issueGroups: [[{ code: 'xxx' }], [{ code: 'yyy' }]],
          },
        },
      ],
    });
  });

  test('each option raises the maximum number of issues at most', () => {
    const shape1 = new Shape()
      .check(() => [{ code: 'xxx' }])
      .check(() => [{ code: 'yyy' }])
      .check(() => [{ code: 'zzz' }]);
    const shape2 = new Shape().check(() => [{ code: 'ppp' }]);

    const shape = new UnionShape([shape1, shape2]);

    expect(shape.try('aaa', { maxIssues: 2 })).toEqual({
      ok: false,
      issues: [
        {
          code: CODE_TYPE_UNION,
          input: 'aaa',
          message: MESSAGE_TYPE_UNION,
          param: {
            inputs: [Type.UNKNOWN],
            issueGroups: [[{ code: 'xxx' }, { code: 'yyy' }], [{ code: 'ppp' }]],
          },
        },
      ],
    });
  });

  test('raises issues of a single object shape from a discriminated union', () => {
    const shape1 = new ObjectShape({ type: new ConstShape('aaa') }, null).check(() => [{ code: 'xxx' }]);
    const shape2 = new ObjectShape({ type: new ConstShape('bbb') }, null).check(() => [{ code: 'yyy' }]);

    const shape = new UnionShape([shape1, shape2]);

    expect(shape.try({ type: 'bbb' })).toEqual({
      ok: false,
      issues: [{ code: 'yyy' }],
    });
  });

  test('raises issues of a single object shape if other shapes do not accept objects', () => {
    const shape1 = new ObjectShape({ type: new ConstShape('aaa') }, null).check(() => [{ code: 'xxx' }]);
    const shape2 = new ObjectShape({ type: new ConstShape('bbb') }, null).check(() => [{ code: 'yyy' }]);

    const shape = new UnionShape([shape1, new ConstShape(null), shape2]);

    expect(shape.parse(null)).toBeNull();
    expect(shape.try({ type: 'bbb' })).toEqual({
      ok: false,
      issues: [{ code: 'yyy' }],
    });
    expect(shape.try({ type: 'ccc' })).toEqual({
      ok: false,
      issues: [
        {
          code: CODE_TYPE_UNION,
          input: { type: 'ccc' },
          message: MESSAGE_TYPE_UNION,
          param: { inputs: [Type.OBJECT, null], issueGroups: null },
        },
      ],
    });
  });

  test('applies operations', () => {
    const shape1 = new Shape();
    const shape2 = new Shape();

    const shape = new UnionShape([shape1, shape2]).check(() => [{ code: 'xxx' }]);

    expect(shape.try({})).toEqual({
      ok: false,
      issues: [{ code: 'xxx' }],
    });
  });

  describe('inputs', () => {
    test('never is erased', () => {
      expect(new UnionShape([new StringShape(), new NeverShape()]).inputs).toEqual([Type.STRING]);
    });

    test('unknown absorbs other types', () => {
      expect(new UnionShape([new StringShape(), new Shape()]).inputs).toEqual([Type.UNKNOWN]);
      expect(new UnionShape([new NeverShape(), new Shape()]).inputs).toEqual([Type.UNKNOWN]);
    });

    test('the array of unique values', () => {
      const shape = new UnionShape([new EnumShape(['aaa', 'bbb']), new EnumShape(['aaa', 'ccc'])]);

      expect(shape.inputs).toEqual(['aaa', 'bbb', 'ccc']);
    });

    test('an empty array if union only contains never', () => {
      const shape = new UnionShape([new NeverShape()]);

      expect(shape.inputs).toEqual([]);
    });
  });

  describe('at', () => {
    test('returns a union of child shapes at key', () => {
      const valueShape1 = new Shape();
      const valueShape2 = new Shape();
      const restShape = new Shape();

      const shape1 = new ObjectShape({ 1: valueShape1, key1: valueShape2 }, null);
      const shape2 = new ArrayShape([], restShape);

      const unionShape1 = new UnionShape([shape1, shape2]);
      const unionShape2 = unionShape1.at(1) as UnionShape<AnyShape[]>;

      expect(unionShape2 instanceof UnionShape).toBe(true);
      expect(unionShape2.shapes.length).toBe(2);
      expect(unionShape2.shapes[0]).toBe(valueShape1);
      expect(unionShape2.shapes[1]).toBe(restShape);
    });

    test('returns non-null child shapes at key', () => {
      const valueShape1 = new Shape();
      const valueShape2 = new Shape();
      const restShape = new Shape();

      const shape1 = new ObjectShape({ 1: valueShape1, key1: valueShape2 }, null);
      const shape2 = new ArrayShape([], restShape);

      const shape = new UnionShape([shape1, shape2]);

      expect(shape.at('key1')).toBe(valueShape2);
    });
  });

  describe('deepPartial', () => {
    test('parses united deep partial objects', () => {
      const shape = new UnionShape([
        new ObjectShape({ key1: new StringShape() }, null),
        new ObjectShape({ key2: new StringShape() }, null),
      ]).deepPartial();

      expect(shape.parse({})).toEqual({});
      expect(shape.parse({ key1: undefined })).toEqual({ key1: undefined });
      expect(shape.parse({ key2: 'aaa' })).toEqual({ key2: 'aaa' });
      expect(shape.parse({ key1: 'aaa', key2: undefined })).toEqual({ key1: 'aaa', key2: undefined });
    });

    test('does not make shapes optional', () => {
      const shape = new UnionShape([new NumberShape()]).deepPartial();

      expect(shape.parse(111)).toBe(111);
      expect(shape.try(undefined)).toEqual({
        ok: false,
        issues: [
          {
            code: CODE_TYPE_UNION,
            message: MESSAGE_TYPE_UNION,
            param: {
              inputs: [Type.NUMBER],
              issueGroups: null,
            },
          },
        ],
      });
    });
  });

  describe('async', () => {
    test('distributes buckets by inputs', async () => {
      const shape1 = spyOnShape(new NumberShape());
      const shape2 = spyOnShape(new StringShape().convertAsync(value => Promise.resolve(value)));
      const shape3 = spyOnShape(new BooleanShape());

      const shape = new UnionShape([shape1, shape2, shape3]);

      expect(shape.isAsync).toBe(true);

      await expect(shape.parseAsync('aaa')).resolves.toBe('aaa');
      expect(shape1._applyAsync).not.toHaveBeenCalled();
      expect(shape2._applyAsync).toHaveBeenCalledTimes(1);
      expect(shape3._applyAsync).not.toHaveBeenCalled();
    });

    test('parses nested unions', async () => {
      const shape1 = spyOnShape(new NumberShape());
      const shape2 = spyOnShape(new StringShape().convertAsync(value => Promise.resolve(value)));
      const shape3 = spyOnShape(new BooleanShape());

      const unionShape1 = spyOnShape(new UnionShape([shape2, shape3]).check(() => null));
      const unionShape2 = new UnionShape([shape1, unionShape1]);

      expect(unionShape2.isAsync).toBe(true);

      await expect(unionShape2.parseAsync('aaa')).resolves.toBe('aaa');
      expect(shape1._applyAsync).not.toHaveBeenCalled();
      expect(shape2._applyAsync).toHaveBeenCalledTimes(1);
      expect(shape3._applyAsync).not.toHaveBeenCalled();
      expect(unionShape1._applyAsync).toHaveBeenCalledTimes(1);
    });

    test('returns the result of the first shape that returned ok', async () => {
      const shape1 = new MockShape().check(() => [{ code: 'xxx' }]);
      const shape2 = new AsyncMockShape();
      const shape3 = new MockShape();

      const shape = new UnionShape([shape1, shape2, shape3]);

      await expect(shape.parseAsync('aaa')).resolves.toBe('aaa');
      expect(shape1._apply).toHaveBeenCalledTimes(1);
      expect(shape2._applyAsync).toHaveBeenCalledTimes(1);
      expect(shape3._apply).not.toHaveBeenCalled();
    });

    test('raises union issue if no shapes returned ok', async () => {
      const shape1 = new Shape().check(() => [{ code: 'xxx' }]);
      const shape2 = new AsyncMockShape().check(() => [{ code: 'yyy' }]);

      const shape = new UnionShape([shape1, shape2]);

      await expect(shape.tryAsync('aaa')).resolves.toEqual({
        ok: false,
        issues: [
          {
            code: CODE_TYPE_UNION,
            input: 'aaa',
            message: MESSAGE_TYPE_UNION,
            param: {
              inputs: [Type.UNKNOWN],
              issueGroups: [[{ code: 'xxx' }], [{ code: 'yyy' }]],
            },
          },
        ],
      });
    });

    test('each option raises the maximum number of issues at most', async () => {
      const shape1 = new Shape()
        .check(() => [{ code: 'xxx' }])
        .check(() => [{ code: 'yyy' }])
        .check(() => [{ code: 'zzz' }]);
      const shape2 = new AsyncMockShape().check(() => [{ code: 'ppp' }]);

      const shape = new UnionShape([shape1, shape2]);

      await expect(shape.tryAsync('aaa', { maxIssues: 2 })).resolves.toEqual({
        ok: false,
        issues: [
          {
            code: CODE_TYPE_UNION,
            input: 'aaa',
            message: MESSAGE_TYPE_UNION,
            param: {
              inputs: [Type.UNKNOWN],
              issueGroups: [[{ code: 'xxx' }, { code: 'yyy' }], [{ code: 'ppp' }]],
            },
          },
        ],
      });
    });

    test('raises issues of a single object shape from a discriminated union', async () => {
      const shape1 = new ObjectShape({ type: new ConstShape('aaa') }, null).check(() => [{ code: 'xxx' }]);
      const shape2 = new ObjectShape(
        {
          type: new ConstShape('bbb'),
          key1: new AsyncMockShape().check(() => [{ code: 'zzz' }]),
        },
        null
      ).check(() => [{ code: 'yyy' }]);

      const shape = new UnionShape([shape1, shape2]);

      await expect(shape.tryAsync({ type: 'bbb' })).resolves.toEqual({
        ok: false,
        issues: [{ code: 'zzz', path: ['key1'] }, { code: 'yyy' }],
      });
    });

    test('applies operations', async () => {
      const shape = new UnionShape([new Shape(), new AsyncMockShape()]).check(() => [{ code: 'xxx' }]);

      await expect(shape.tryAsync({})).resolves.toEqual({
        ok: false,
        issues: [{ code: 'xxx' }],
      });
    });

    test('does not swallow errors', async () => {
      const shape = new UnionShape([
        new AsyncMockShape().refine(() => false),
        new AsyncMockShape().check(() => {
          throw new Error('expected');
        }),
      ]);

      await expect(shape.tryAsync(111)).rejects.toEqual(new Error('expected'));
    });
  });
});

describe('getDiscriminator', () => {
  test('returns the discriminator key and corresponding values for each shape in the union', () => {
    expect(
      getDiscriminator([
        new ObjectShape({ type: new ConstShape('aaa') }, null),
        new ObjectShape({ type: new ConstShape('bbb') }, null),
      ])
    ).toEqual({
      key: 'type',
      valueGroups: [['aaa'], ['bbb']],
    });
  });

  test('returns the discriminator key if there are multiple keys', () => {
    expect(
      getDiscriminator([
        new ObjectShape(
          {
            type1: new ConstShape('aaa'),
            type2: new ConstShape('bbb'),
          },
          null
        ),
        new ObjectShape(
          {
            type1: new ConstShape('aaa'),
            type2: new ConstShape('ccc'),
          },
          null
        ),
      ])
    ).toEqual({
      key: 'type2',
      valueGroups: [['bbb'], ['ccc']],
    });
  });

  test('returns the discriminator for enum values', () => {
    expect(
      getDiscriminator([
        new ObjectShape({ type: new EnumShape(['aaa', 'bbb']) }, null),
        new ObjectShape({ type: new ConstShape('ccc') }, null),
      ])
    ).toEqual({
      key: 'type',
      valueGroups: [['aaa', 'bbb'], ['ccc']],
    });
  });

  test('returns null if there is no property with distinct discrete properties', () => {
    expect(
      getDiscriminator([
        new ObjectShape({ type: new EnumShape(['aaa', 'bbb']) }, null),
        new ObjectShape({ type: new ConstShape('bbb') }, null),
      ])
    ).toBeNull();

    expect(
      getDiscriminator([
        new ObjectShape({ type: new NumberShape() }, null),
        new ObjectShape({ type: new ConstShape(111) }, null),
      ])
    ).toBeNull();

    expect(
      getDiscriminator([
        new ObjectShape({ type: new NeverShape() }, null),
        new ObjectShape({ type: new ConstShape(111) }, null),
      ])
    ).toBeNull();
  });

  test('returns the discriminator of object shapes if other shapes do not accept objects', () => {
    expect(
      getDiscriminator([
        new ObjectShape({ type: new ConstShape('aaa') }, null),
        new ConstShape(null),
        new ObjectShape({ type: new ConstShape('bbb') }, null),
        new DateShape(),
      ])
    ).toEqual({
      key: 'type',
      valueGroups: [['aaa'], ['bbb']],
    });
  });

  test('returns null if there is another shape that accepts objects', () => {
    const shape1 = new ObjectShape({ type: new ConstShape('aaa') }, null);
    const shape2 = new ObjectShape({ type: new ConstShape('bbb') }, null);

    expect(getDiscriminator([shape1, shape2, new Shape()])).toBeNull();
    expect(getDiscriminator([shape1, shape2, new ReadonlyShape(shape1)])).toBeNull();
    expect(getDiscriminator([shape1, shape2, new EnumShape([111, {}])])).toBeNull();
  });

  test('returns null if there are not enough object shapes', () => {
    const shape = new ObjectShape({ type: new ConstShape('aaa') }, null);

    expect(getDiscriminator([])).toBeNull();
    expect(getDiscriminator([shape])).toBeNull();
    expect(getDiscriminator([shape, new StringShape()])).toBeNull();
  });

  test('works with composite shapes', () => {
    expect(
      getDiscriminator([
        new ObjectShape(
          {
            type: new UnionShape([
              new IntersectionShape([new EnumShape(['aaa', 'bbb']), new ConstShape(['bbb', 'ccc'])]),
              new EnumShape(['bbb', 'ddd']),
            ]),
          },
          null
        ),
        new ObjectShape({ type: new ConstShape('aaa') }, null),
      ])
    ).toEqual({
      key: 'type',
      valueGroups: [['bbb', 'ddd'], ['aaa']],
    });
  });
});

describe('createDiscriminatorLookup', () => {
  test('returns lookup for enum values', () => {
    const shape1 = new ObjectShape({ type: new EnumShape(['aaa', 'bbb']) }, null);
    const shape2 = new ObjectShape({ type: new EnumShape([111, 222]) }, null);

    const lookup = createDiscriminatorLookup([shape1, shape2], getDiscriminator([shape1, shape2])!)!;

    expect(lookup({ type: 'xxx' }).length).toBe(0);
    expect(lookup({ type: 'aaa' })[0]).toBe(shape1);
    expect(lookup({ type: 'bbb' })[0]).toBe(shape1);
    expect(lookup({ type: 111 })[0]).toBe(shape2);
    expect(lookup({ type: 222 })[0]).toBe(shape2);
  });

  test('returns lookup for const values', () => {
    const shape1 = new ObjectShape({ type: new ConstShape('aaa') }, null);
    const shape2 = new ObjectShape({ type: new ConstShape(111) }, null);

    const lookup = createDiscriminatorLookup([shape1, shape2], getDiscriminator([shape1, shape2])!)!;

    expect(lookup({ type: 'xxx' }).length).toBe(0);
    expect(lookup({ type: 'aaa' })[0]).toBe(shape1);
    expect(lookup({ type: 111 })[0]).toBe(shape2);
  });

  test('returns lookup for many values', () => {
    const shapes: ObjectShape<any, null>[] = [];

    for (let i = 0; i < 20; ++i) {
      shapes.push(new ObjectShape({ type: new ConstShape(i) }, null));
    }

    const lookup = createDiscriminatorLookup(shapes, getDiscriminator(shapes)!);

    expect(lookup({ type: 0 })[0]).toBe(shapes[0]);
    expect(lookup({ type: 19 })[0]).toBe(shapes[19]);
    expect(lookup({ type: 20 }).length).toBe(0);
    expect(lookup(19).length).toBe(0);
  });

  test('returns lookup for NaN', () => {
    const shape1 = new ObjectShape({ type: new ConstShape(NaN) }, null);
    const shape2 = new ObjectShape({ type: new ConstShape(undefined) }, null);

    const lookup = createDiscriminatorLookup([shape1, shape2], getDiscriminator([shape1, shape2])!)!;

    expect(lookup({ type: NaN })[0]).toBe(shape1);
    expect(lookup({})[0]).toBe(shape2);
    expect(lookup({ type: 111 }).length).toBe(0);
    expect(lookup(undefined).length).toBe(0);
  });
});

describe('createLookup', () => {
  test('returns type-based lookup', () => {
    const shape1 = new StringShape();
    const shape2 = new NumberShape();

    const lookup = createLookup([shape1, shape2]);

    expect(lookup(true).length).toBe(0);
    expect(lookup('aaa')[0]).toBe(shape1);
    expect(lookup(111)[0]).toBe(shape2);
  });

  test('a type passed as an input is an object', () => {
    const shape1 = new StringShape();
    const shape2 = new ObjectShape({}, null);

    const lookup = createLookup([shape1, shape2]);

    expect(lookup(Type.STRING).length).toBe(1);
    expect(lookup(Type.STRING)[0]).toBe(shape2);
    expect(lookup(Type.UNKNOWN)[0]).toBe(shape2);

    expect(new UnionShape([shape1, shape2]).parse(Type.UNKNOWN)).toBe(Type.UNKNOWN);
    expect(new UnionShape([shape1, new NumberShape()]).try(Type.UNKNOWN).ok).toBe(false);
  });

  test('uses the discriminator of object shapes if other shapes do not accept objects', () => {
    const shape1 = new ObjectShape({ type: new ConstShape('aaa') }, null);
    const shape2 = new ObjectShape({ type: new ConstShape('bbb') }, null);
    const shape3 = new DateShape();
    const shape4 = new StringShape();

    const lookup = createLookup([shape1, shape2, shape3, shape4]);

    expect(lookup({ type: 'aaa' })).toEqual([shape1]);
    expect(lookup({ type: 'bbb' })).toEqual([shape2]);
    expect(lookup({ type: 'ccc' }).length).toBe(0);
    expect(lookup(Object.assign(new Date(), { type: 'aaa' }))).toEqual([shape3]);
    expect(lookup('aaa')).toEqual([shape4]);
    expect(lookup(111).length).toBe(0);

    // A type that is passed as an input is an object
    expect(lookup(Type.STRING).length).toBe(0);
  });

  test('does not use the discriminator if another shape accepts objects', () => {
    const shape1 = new ObjectShape({ type: new ConstShape('aaa') }, null);
    const shape2 = new ObjectShape({ type: new ConstShape('bbb') }, null);
    const shape3 = new Shape();

    const lookup = createLookup([shape1, shape2, shape3]);

    expect(lookup({ type: 'bbb' })).toEqual([shape1, shape2, shape3]);
    expect(lookup('aaa')).toEqual([shape3]);
  });

  test('shapes with unknown inputs are matched with any input', () => {
    const shape1 = new Shape();
    const shape2 = new NumberShape();

    const lookup = createLookup([shape1, shape2]);

    expect(lookup(true).length).toBe(1);
    expect(lookup(true)[0]).toBe(shape1);

    expect(lookup(111).length).toBe(2);
    expect(lookup(111)[0]).toBe(shape1);
    expect(lookup(111)[1]).toBe(shape2);
  });

  test('never shapes are ignored', () => {
    const lookup = createLookup([new NeverShape()]);

    expect(lookup(111).length).toBe(0);
  });
});
