import { describe, expect, test } from 'vitest';
import { CODE_DATE_MAX, CODE_DATE_MIN, ERROR_DATE_EXPECTED } from '../../main/constants.ts';
import { DateShape } from '../../main/index.ts';

const currDate = new Date(Date.UTC(2024, 8, 2, 16, 15, 53, 299));
const prevDate = new Date(currDate.getTime() - 1);
const nextDate = new Date(currDate.getTime() + 1);

describe('min/after', () => {
  test('raises if value is not greater than or equal', () => {
    const issues = [
      { code: CODE_DATE_MIN, input: prevDate, param: currDate, message: 'Must not be before 2024-09-02T16:15:53.299Z' },
    ];

    expect(new DateShape().min(currDate).try(prevDate)).toEqual({ ok: false, issues });
    expect(new DateShape().after(currDate).try(prevDate)).toEqual({ ok: false, issues });

    expect(new DateShape().min(currDate).parse(currDate)).toBe(currDate);
    expect(new DateShape().min(currDate).parse(nextDate)).toBe(nextDate);
    expect(new DateShape().after(currDate).parse(currDate)).toBe(currDate);
  });

  test('overrides message', () => {
    expect(new DateShape().min(currDate, { message: 'xxx', meta: 'yyy' }).try(prevDate)).toEqual({
      ok: false,
      issues: [{ code: CODE_DATE_MIN, input: prevDate, param: currDate, message: 'xxx', meta: 'yyy' }],
    });
  });
});

describe('max/before', () => {
  test('raises if value is not less than or equal', () => {
    const issues = [
      { code: CODE_DATE_MAX, input: nextDate, param: currDate, message: 'Must not be after 2024-09-02T16:15:53.299Z' },
    ];

    expect(new DateShape().max(currDate).try(nextDate)).toEqual({ ok: false, issues });
    expect(new DateShape().before(currDate).try(nextDate)).toEqual({ ok: false, issues });

    expect(new DateShape().max(currDate).parse(currDate)).toBe(currDate);
    expect(new DateShape().max(currDate).parse(prevDate)).toBe(prevDate);
    expect(new DateShape().before(currDate).parse(currDate)).toBe(currDate);
  });

  test('overrides message', () => {
    expect(new DateShape().max(currDate, { message: 'xxx', meta: 'yyy' }).try(nextDate)).toEqual({
      ok: false,
      issues: [{ code: CODE_DATE_MAX, input: nextDate, param: currDate, message: 'xxx', meta: 'yyy' }],
    });
  });
});

describe('toISOString', () => {
  test('converts date to ISO string', () => {
    expect(new DateShape().toISOString().parse(currDate)).toBe(currDate.toISOString());
  });
});

describe('toMilliseconds', () => {
  test('converts date to milliseconds', () => {
    expect(new DateShape().toMilliseconds().parse(currDate)).toBe(currDate.getTime());
  });
});

test('throws if a date is compared with an invalid date', () => {
  const shape = new DateShape();
  const error = new Error(ERROR_DATE_EXPECTED);

  expect(() => shape.min('aaa')).toThrow(error);
  expect(() => shape.after(new Date(NaN))).toThrow(error);
  expect(() => shape.max('aaa')).toThrow(error);
  expect(() => shape.before(NaN)).toThrow(error);
});
