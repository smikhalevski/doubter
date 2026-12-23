import { describe, expect, test } from 'vitest';
import * as d from '../../main/index.js';
import { addCheckOperation, CheckOperation } from '../../main/internal/shapes.js';

describe('addCheckOperation', () => {
  test('adds an operation that raises an issue if the predicate returns false', () => {
    const shape = addCheckOperation(d.number(), 'aaa', 'bbb', 111, undefined, value => value > 0);

    expect(shape.parse(222)).toBe(222);
    expect(shape.try(-222)).toEqual({
      ok: false,
      issues: [{ code: 'aaa', input: -222, message: 'bbb', param: 111 }],
    });
  });

  test('returns the clone of the shape', () => {
    const shape = d.number().gt(0);

    expect(addCheckOperation(shape, 'aaa', 'bbb', 111, undefined, () => true)).not.toBe(shape);
    expect(shape.operations.length).toBe(1);
  });

  test('adds an operation that has the predicate', () => {
    const predicate = () => true;
    const operation = addCheckOperation(d.number(), 'aaa', 'bbb', 111, undefined, predicate).operations[0];

    expect(operation).toBeInstanceOf(CheckOperation);
    expect(operation).toEqual({
      type: 'aaa',
      param: 111,
      isAsync: false,
      tolerance: 'auto',
      callback: expect.any(Function),
      predicate,
    });
  });
});
