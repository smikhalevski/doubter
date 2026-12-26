/**
 * The plugin that enhances {@link core!BigIntShape BigIntShape} with additional methods.
 *
 * ```ts
 * import * as d from 'doubter/core';
 * import 'doubter/plugin/bigint-essentials';
 *
 * d.bigint().nonNegative();
 * ```
 *
 * @module plugin/bigint-essentials
 */

import {
  CODE_BIGINT_GT,
  CODE_BIGINT_GTE,
  CODE_BIGINT_LT,
  CODE_BIGINT_LTE,
  CODE_BIGINT_MULTIPLE_OF,
  MESSAGE_BIGINT_GT,
  MESSAGE_BIGINT_GTE,
  MESSAGE_BIGINT_LT,
  MESSAGE_BIGINT_LTE,
  MESSAGE_BIGINT_MULTIPLE_OF,
} from '../constants.ts';
import { addCheckOperation } from '../internal/shapes.ts';
import { BigIntShape } from '../shape/BigIntShape.ts';
import type { IssueOptions, Message } from '../types.ts';

declare module '../core.ts' {
  export interface BigIntShape {
    /**
     * Constrains the bigint to be greater than zero.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/bigint-essentials! plugin/bigint-essentials}
     */
    positive(options?: IssueOptions | Message): this;

    /**
     * Constrains the bigint to be less than zero.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/bigint-essentials! plugin/bigint-essentials}
     */
    negative(options?: IssueOptions | Message): this;

    /**
     * Constrains the bigint to be less or equal to zero.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/bigint-essentials! plugin/bigint-essentials}
     */
    nonPositive(options?: IssueOptions | Message): this;

    /**
     * Constrains the bigint to be greater or equal to zero.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/bigint-essentials! plugin/bigint-essentials}
     */
    nonNegative(options?: IssueOptions | Message): this;

    /**
     * Constrains the bigint to be between the inclusive minimum and maximum.
     *
     * @param minValue The inclusive minimum value.
     * @param maxValue The inclusive maximum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/bigint-essentials! plugin/bigint-essentials}
     */
    between(
      minValue: bigint | number | string,
      maxValue: bigint | number | string,
      options?: IssueOptions | Message
    ): this;

    /**
     * Constrains the bigint to be greater than the value.
     *
     * @param value The exclusive minimum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/bigint-essentials! plugin/bigint-essentials}
     */
    gt(value: bigint | number | string, options?: IssueOptions | Message): this;

    /**
     * Constrains the bigint to be less than the value.
     *
     * @param value The exclusive maximum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/bigint-essentials! plugin/bigint-essentials}
     */
    lt(value: bigint | number | string, options?: IssueOptions | Message): this;

    /**
     * Constrains the bigint to be greater than or equal to the value.
     *
     * @param value The inclusive minimum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/bigint-essentials! plugin/bigint-essentials}
     */
    gte(value: bigint | number | string, options?: IssueOptions | Message): this;

    /**
     * Constrains the bigint to be less than or equal to the value.
     *
     * @param value The inclusive maximum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/bigint-essentials! plugin/bigint-essentials}
     */
    lte(value: bigint | number | string, options?: IssueOptions | Message): this;

    /**
     * Constrains the bigint to be greater than or equal to the value.
     *
     * @param value The inclusive minimum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @alias {@link BigIntShape.gte}
     * @group Plugin Methods
     * @plugin {@link plugin/bigint-essentials! plugin/bigint-essentials}
     */
    min(value: bigint | number | string, options?: IssueOptions | Message): this;

    /**
     * Constrains the bigint to be less than or equal to the value.
     *
     * @param value The inclusive maximum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @alias {@link BigIntShape.lte}
     * @group Plugin Methods
     * @plugin {@link plugin/bigint-essentials! plugin/bigint-essentials}
     */
    max(value: bigint | number | string, options?: IssueOptions | Message): this;

    /**
     * Constrains the bigint to be a multiple of the divisor.
     *
     * @param divisor The bigint by which the input should be divisible without a remainder.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/bigint-essentials! plugin/bigint-essentials}
     */
    multipleOf(divisor: bigint | number | string, options?: IssueOptions | Message): this;
  }
}

BigIntShape.prototype.positive = function (issueOptions) {
  return this.gt(0, issueOptions);
};

BigIntShape.prototype.negative = function (issueOptions) {
  return this.lt(0, issueOptions);
};

BigIntShape.prototype.nonPositive = function (issueOptions) {
  return this.lte(0, issueOptions);
};

BigIntShape.prototype.nonNegative = function (issueOptions) {
  return this.gte(0, issueOptions);
};

BigIntShape.prototype.between = function (minValue, maxValue, issueOptions) {
  return this.gte(minValue, issueOptions).lte(maxValue, issueOptions);
};

BigIntShape.prototype.gt = function (value, issueOptions) {
  const param = BigInt(value);

  return addCheckOperation(this, CODE_BIGINT_GT, MESSAGE_BIGINT_GT, param, issueOptions, value => value > param);
};

BigIntShape.prototype.lt = function (value, issueOptions) {
  const param = BigInt(value);

  return addCheckOperation(this, CODE_BIGINT_LT, MESSAGE_BIGINT_LT, param, issueOptions, value => value < param);
};

BigIntShape.prototype.gte = BigIntShape.prototype.min = function (value, issueOptions) {
  const param = BigInt(value);

  return addCheckOperation(this, CODE_BIGINT_GTE, MESSAGE_BIGINT_GTE, param, issueOptions, value => value >= param);
};

BigIntShape.prototype.lte = BigIntShape.prototype.max = function (value, issueOptions) {
  const param = BigInt(value);

  return addCheckOperation(this, CODE_BIGINT_LTE, MESSAGE_BIGINT_LTE, param, issueOptions, value => value <= param);
};

BigIntShape.prototype.multipleOf = function (divisor, issueOptions) {
  const param = BigInt(divisor);

  return addCheckOperation(
    this,
    CODE_BIGINT_MULTIPLE_OF,
    MESSAGE_BIGINT_MULTIPLE_OF,
    param,
    issueOptions,
    // Division by zero throws a RangeError
    value => param !== 0n && value % param === 0n
  );
};
