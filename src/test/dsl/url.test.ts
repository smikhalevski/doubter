import { describe, expect, test } from 'vitest';
import { CODE_STRING_URL, CODE_TYPE_STRING } from '../../main/constants.js';
// Plugins aren't imported here, since the shortcut must import the plugin it needs
import * as d from '../../main/core.js';

describe('url', () => {
  test('returns a string shape', () => {
    expect(d.url()).toBeInstanceOf(d.StringShape);
    expect(d.url().parse('https://example.com')).toBe('https://example.com');
  });

  test('uses options for both type and URL issues', () => {
    const shape = d.url('aaa');

    expect(shape.try(111)).toEqual({ ok: false, issues: [{ code: CODE_TYPE_STRING, input: 111, message: 'aaa' }] });
    expect(shape.try('bbb')).toEqual({ ok: false, issues: [{ code: CODE_STRING_URL, input: 'bbb', message: 'aaa' }] });
  });
});
