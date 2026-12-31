/**
 * The plugin that enhances {@link core!DateShape DateShape} with additional methods.
 *
 * ```ts
 * import * as d from 'doubter/core';
 * import 'doubter/plugin/date-essentials';
 *
 * d.date().after(Date.now());
 * ```
 *
 * @module plugin/date-essentials
 */

import { CODE_DATE_MAX, CODE_DATE_MIN, ERROR_DATE_EXPECTED, MESSAGE_DATE_MAX, MESSAGE_DATE_MIN } from '../constants.ts';
import { isValidDate } from '../internal/lang.ts';
import { addCheckOperation } from '../internal/shapes.ts';
import { DateShape } from '../shape/DateShape.ts';
import type { IssueOptions, Message } from '../types.ts';

declare module '../core.ts' {
  export interface DateShape {
    /**
     * Constrains the input date to be greater than or equal to another date.
     *
     * @param value The inclusive minimum date.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/date-essentials! plugin/date-essentials}
     */
    min(value: Date | number | string, options?: IssueOptions | Message): this;

    /**
     * Constrains the input date to be less than or equal to another date.
     *
     * @param value The inclusive maximum date.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/date-essentials! plugin/date-essentials}
     */
    max(value: Date | number | string, options?: IssueOptions | Message): this;

    /**
     * Constrains the input date to be greater than or equal to another date.
     *
     * @param value The inclusive minimum date.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @alias {@link DateShape.min}
     * @group Plugin Methods
     * @plugin {@link plugin/date-essentials! plugin/date-essentials}
     */
    after(value: Date | number | string, options?: IssueOptions | Message): this;

    /**
     * Constrains the input date to be less than or equal to another date.
     *
     * @param value The inclusive maximum date.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @alias {@link DateShape.max}
     * @group Plugin Methods
     * @plugin {@link plugin/date-essentials! plugin/date-essentials}
     */
    before(value: Date | number | string, options?: IssueOptions | Message): this;

    /**
     * Converts date to an ISO string.
     *
     * @group Plugin Methods
     * @plugin {@link plugin/date-essentials! plugin/date-essentials}
     */
    toISOString(): Shape<Date, string>;

    /**
     * Converts date to the number of milliseconds since the Unix epoch.
     *
     * @group Plugin Methods
     * @plugin {@link plugin/date-essentials! plugin/date-essentials}
     */
    toMilliseconds(): Shape<Date, number>;
  }
}

DateShape.prototype.min = DateShape.prototype.after = function (value, issueOptions) {
  const param = toValidDate(value);

  return addCheckOperation(
    this,
    CODE_DATE_MIN,
    MESSAGE_DATE_MIN,
    param,
    issueOptions,
    value => value.getTime() >= param.getTime()
  );
};

DateShape.prototype.max = DateShape.prototype.before = function (value, issueOptions) {
  const param = toValidDate(value);

  return addCheckOperation(
    this,
    CODE_DATE_MAX,
    MESSAGE_DATE_MAX,
    param,
    issueOptions,
    value => value.getTime() <= param.getTime()
  );
};

DateShape.prototype.toISOString = function () {
  return this.convert(toISOString);
};

DateShape.prototype.toMilliseconds = function () {
  return this.convert(toMilliseconds);
};

/**
 * Converts the value to a date, or throws if the date is invalid.
 */
function toValidDate(value: Date | number | string): Date {
  const date = new Date(value);

  if (!isValidDate(date)) {
    throw new Error(ERROR_DATE_EXPECTED);
  }

  return date;
}

function toISOString(date: Date): string {
  return date.toISOString();
}

function toMilliseconds(date: Date): number {
  return date.getTime();
}
