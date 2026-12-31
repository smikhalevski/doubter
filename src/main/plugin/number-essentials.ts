/**
 * The plugin that enhances {@link core!NumberShape NumberShape} with additional methods.
 *
 * ```ts
 * import * as d from 'doubter/core';
 * import 'doubter/plugin/number-essentials';
 *
 * d.number().positive();
 * ```
 *
 * @module plugin/number-essentials
 */

import {
  CODE_NUMBER_FINITE,
  CODE_NUMBER_GT,
  CODE_NUMBER_GTE,
  CODE_NUMBER_INT,
  CODE_NUMBER_LT,
  CODE_NUMBER_LTE,
  CODE_NUMBER_MULTIPLE_OF,
  ERROR_NUMBER_EXPECTED,
  MESSAGE_NUMBER_FINITE,
  MESSAGE_NUMBER_GT,
  MESSAGE_NUMBER_GTE,
  MESSAGE_NUMBER_INT,
  MESSAGE_NUMBER_LT,
  MESSAGE_NUMBER_LTE,
  MESSAGE_NUMBER_MULTIPLE_OF,
} from '../constants.ts';
import { addCheckOperation } from '../internal/shapes.ts';
import { NumberShape } from '../shape/NumberShape.ts';
import type { IssueOptions, Message } from '../types.ts';
import { toIssueOptions } from '../utils.ts';

export interface MultipleOfOptions extends IssueOptions {
  /**
   * The non-negative integer, the number of decimal digits that are considered significant for floating number
   * comparison.
   *
   * By default, {@link core!NumberShape.multipleOf NumberShape.multipleOf} uses
   * [the modulo operator](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Remainder) which
   * may produce unexpected results when used with floating point numbers. This happens because of
   * [the way numbers are represented by IEEE 754](https://docs.oracle.com/cd/E19957-01/806-3568/ncg_goldberg.html).
   *
   * For example, for small dividers such as 0.01 the result of the division is usually not integer (even when it should
   * be integer). If you need to use fractional dividers set this option to some positive integer to have `multipleOf`
   * validated using this formula:
   *
   * ```
   * Math.abs(Math.round(value / divisor) - value / divisor) <= Math.pow(10, -precision)
   * ```
   */
  precision?: number;
}

declare module '../core.ts' {
  export interface NumberShape {
    /**
     * Constrains the number to be a finite number.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    finite(options?: IssueOptions | Message): this;

    /**
     * Constrains the number to be an integer.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    int(options?: IssueOptions | Message): this;

    /**
     * Constrains the number to be greater than zero.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    positive(options?: IssueOptions | Message): this;

    /**
     * Constrains the number to be less than zero.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    negative(options?: IssueOptions | Message): this;

    /**
     * Constrains the number to be less or equal to zero.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    nonPositive(options?: IssueOptions | Message): this;

    /**
     * Constrains the number to be greater or equal to zero.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    nonNegative(options?: IssueOptions | Message): this;

    /**
     * Constrains the number to be between the inclusive minimum and maximum.
     *
     * @param minValue The inclusive minimum value.
     * @param maxValue The inclusive maximum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    between(minValue: number, maxValue: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the number to be greater than the value.
     *
     * @param value The exclusive minimum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    gt(value: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the number to be less than the value.
     *
     * @param value The exclusive maximum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    lt(value: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the number to be greater than or equal to the value.
     *
     * @param value The inclusive minimum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    gte(value: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the number to be less than or equal to the value.
     *
     * @param value The inclusive maximum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    lte(value: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the number to be greater than or equal to the value.
     *
     * @param value The inclusive minimum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @alias {@link NumberShape.gte}
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    min(value: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the number to be less than or equal to the value.
     *
     * @param value The inclusive maximum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @alias {@link NumberShape.lte}
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    max(value: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the number to be a multiple of the divisor.
     *
     * @param divisor The positive number by which the input should be divisible without a remainder.
     * @param options The check options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    multipleOf(divisor: number, options?: MultipleOfOptions | Message): this;

    /**
     * Number must be between `Number.MIN_SAFE_INTEGER` and `Number.MAX_SAFE_INTEGER`.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/number-essentials! plugin/number-essentials}
     */
    safe(options?: IssueOptions | Message): this;
  }
}

NumberShape.prototype.finite = function (issueOptions) {
  return addCheckOperation(this, CODE_NUMBER_FINITE, MESSAGE_NUMBER_FINITE, undefined, issueOptions, Number.isFinite);
};

NumberShape.prototype.int = function (issueOptions) {
  return addCheckOperation(this, CODE_NUMBER_INT, MESSAGE_NUMBER_INT, undefined, issueOptions, Number.isInteger);
};

NumberShape.prototype.positive = function (issueOptions) {
  return this.gt(0, issueOptions);
};

NumberShape.prototype.negative = function (issueOptions) {
  return this.lt(0, issueOptions);
};

NumberShape.prototype.nonPositive = function (issueOptions) {
  return this.lte(0, issueOptions);
};

NumberShape.prototype.nonNegative = function (issueOptions) {
  return this.gte(0, issueOptions);
};

NumberShape.prototype.between = function (minValue, maxValue, issueOptions) {
  return this.gte(minValue, issueOptions).lte(maxValue, issueOptions);
};

NumberShape.prototype.gt = function (param, issueOptions) {
  assertNotNaN(param);

  return addCheckOperation(this, CODE_NUMBER_GT, MESSAGE_NUMBER_GT, param, issueOptions, value => value > param);
};

NumberShape.prototype.lt = function (param, issueOptions) {
  assertNotNaN(param);

  return addCheckOperation(this, CODE_NUMBER_LT, MESSAGE_NUMBER_LT, param, issueOptions, value => value < param);
};

NumberShape.prototype.gte = NumberShape.prototype.min = function (param, issueOptions) {
  assertNotNaN(param);

  return addCheckOperation(this, CODE_NUMBER_GTE, MESSAGE_NUMBER_GTE, param, issueOptions, value => value >= param);
};

NumberShape.prototype.lte = NumberShape.prototype.max = function (param, issueOptions) {
  assertNotNaN(param);

  return addCheckOperation(this, CODE_NUMBER_LTE, MESSAGE_NUMBER_LTE, param, issueOptions, value => value <= param);
};

NumberShape.prototype.multipleOf = function (param, issueOptions) {
  const { precision } = toIssueOptions(issueOptions);

  const epsilon = precision !== undefined ? 10 ** -precision : 0;

  return addCheckOperation(this, CODE_NUMBER_MULTIPLE_OF, MESSAGE_NUMBER_MULTIPLE_OF, param, issueOptions, value =>
    epsilon === 0 ? value % param === 0 : Math.abs(Math.round(value / param) - value / param) <= epsilon
  );
};

NumberShape.prototype.safe = function (issueOptions) {
  return this.min(Number.MIN_SAFE_INTEGER, issueOptions).max(Number.MAX_SAFE_INTEGER, issueOptions);
};

/**
 * Throws if the value is `NaN`, since any comparison with it is `false`, so the shape would reject all numbers.
 */
function assertNotNaN(value: number): void {
  if (value !== value) {
    throw new Error(ERROR_NUMBER_EXPECTED);
  }
}
