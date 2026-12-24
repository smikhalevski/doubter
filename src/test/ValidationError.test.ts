import { describe, expect, test, vi } from 'vitest';
import { ValidationError } from '../main/index.js';

describe('ValidationError', () => {
  test('creates message from issues', () => {
    const error = new ValidationError([{ code: 'aaa' }, { message: 'bbb' }]);

    expect(error.toString()).toBe('ValidationError: [{ code: "aaa" }, { message: "bbb" }]');
  });

  test('creates message when it is read for the first time', () => {
    const issues = [{ code: 'aaa' }];
    const error = new ValidationError(issues);

    expect(Object.getOwnPropertyDescriptor(error, 'message')).toBeUndefined();

    issues[0].code = 'bbb';

    expect(error.message).toBe('[{ code: "bbb" }]');

    issues[0].code = 'ccc';

    expect(error.message).toBe('[{ code: "bbb" }]');
    expect(Object.getOwnPropertyDescriptor(error, 'message')).toEqual({
      value: '[{ code: "bbb" }]',
      configurable: true,
      enumerable: false,
      writable: true,
    });
  });

  test('creates message of a frozen error', () => {
    const error = Object.freeze(new ValidationError([{ code: 'aaa' }]));

    expect(error.message).toBe('[{ code: "aaa" }]');
    expect(error.message).toBe('[{ code: "aaa" }]');
    expect(Object.getOwnPropertyDescriptor(error, 'message')).toBeUndefined();
  });

  test('does not read inputs of issues when an error is created', () => {
    const getterMock = vi.fn(() => 111);

    const input = {
      get aaa() {
        return getterMock();
      },
    };

    const error = new ValidationError([{ input }]);

    expect(getterMock).not.toHaveBeenCalled();
    expect(error.message).toBe('[{ input: { aaa: 111 } }]');
    expect(getterMock).toHaveBeenCalledTimes(1);
  });

  test('creates message if a getter of an input throws', () => {
    const input = {
      get aaa(): never {
        throw new Error('expected');
      },
    };

    expect(new ValidationError([{ code: 'aaa', input }]).message).toBe('[{ code: "aaa", input: [Exception] }]');
  });

  test('creates message if an input cannot be inspected', () => {
    const error = new ValidationError([{ code: 'aaa', input: Object.create(Date.prototype) }]);

    expect(error.message).toBe('[{ code: "aaa", input: [Exception] }]');
  });

  test('uses the message passed to the constructor', () => {
    const error = new ValidationError([{}], 'aaa');

    expect(error.message).toBe('aaa');
    expect(error.toString()).toBe('ValidationError: aaa');
  });

  test('uses custom message', () => {
    const error = new ValidationError([{}]);

    error.message = 'aaa';

    expect(error.message).toBe('aaa');

    error.message = 'bbb';

    expect(error.message).toBe('bbb');
  });
});
