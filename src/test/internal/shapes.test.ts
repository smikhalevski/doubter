import { describe, expect, test } from 'vitest';
import * as d from '../../main/index.js';
import { addCheckOperation, CheckOperation, unshiftIssuesPath } from '../../main/internal/shapes.js';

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

describe('unshiftIssuesPath', () => {
  test('prepends the key to the path of each issue', () => {
    const issues: d.Issue[] = [{}, { path: ['aaa'] }, { path: ['aaa', 'bbb'] }, { path: ['aaa', 'bbb', 'ccc'] }];

    unshiftIssuesPath(issues, 111);

    expect(issues).toEqual([
      { path: [111] },
      { path: [111, 'aaa'] },
      { path: [111, 'aaa', 'bbb'] },
      { path: [111, 'aaa', 'bbb', 'ccc'] },
    ]);

    unshiftIssuesPath(issues, 222);

    expect(issues).toEqual([
      { path: [222, 111] },
      { path: [222, 111, 'aaa'] },
      { path: [222, 111, 'aaa', 'bbb'] },
      { path: [222, 111, 'aaa', 'bbb', 'ccc'] },
    ]);
  });

  test('replaces the path that is not an array', () => {
    const issues = [{ path: 'aaa' as never }];

    unshiftIssuesPath(issues, 111);

    expect(issues).toEqual([{ path: [111] }]);
  });
});
