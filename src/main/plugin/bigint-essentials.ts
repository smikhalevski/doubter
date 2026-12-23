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
  CODE_BIGINT_LT,
  CODE_BIGINT_MAX,
  CODE_BIGINT_MIN,
  CODE_BIGINT_MULTIPLE_OF,
  MESSAGE_BIGINT_GT,
  MESSAGE_BIGINT_LT,
  MESSAGE_BIGINT_MAX,
  MESSAGE_BIGINT_MIN,
  MESSAGE_BIGINT_MULTIPLE_OF,
} from '../constants.js';
import { BigIntShape } from '../shape/BigIntShape.js';
import { IssueOptions, Message } from '../types.js';
import { createIssue } from '../utils.js';

declare module '../core.js' {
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
    min(value: bigint | number | string, options?: IssueOptions | Message): this;

    /**
     * Constrains the bigint to be less than or equal to the value.
     *
     * @param value The inclusive maximum value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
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
  return this.min(1, issueOptions);
};

BigIntShape.prototype.negative = function (issueOptions) {
  return this.max(-1, issueOptions);
};

BigIntShape.prototype.nonPositive = function (issueOptions) {
  return this.max(0, issueOptions);
};

BigIntShape.prototype.nonNegative = function (issueOptions) {
  return this.min(0, issueOptions);
};

BigIntShape.prototype.between = function (minValue, maxValue, issueOptions) {
  return this.min(minValue, issueOptions).max(maxValue, issueOptions);
};

BigIntShape.prototype.gt = function (value, issueOptions) {
  return this.addOperation(
    (value, param, options) => {
      if (value > param) {
        return null;
      }
      return [createIssue(CODE_BIGINT_GT, value, MESSAGE_BIGINT_GT, param, options, issueOptions)];
    },
    { type: CODE_BIGINT_GT, param: BigInt(value) }
  );
};

BigIntShape.prototype.lt = function (value, issueOptions) {
  return this.addOperation(
    (value, param, options) => {
      if (value < param) {
        return null;
      }
      return [createIssue(CODE_BIGINT_LT, value, MESSAGE_BIGINT_LT, param, options, issueOptions)];
    },
    { type: CODE_BIGINT_LT, param: BigInt(value) }
  );
};

BigIntShape.prototype.min = function (value, issueOptions) {
  return this.addOperation(
    (value, param, options) => {
      if (value >= param) {
        return null;
      }
      return [createIssue(CODE_BIGINT_MIN, value, MESSAGE_BIGINT_MIN, param, options, issueOptions)];
    },
    { type: CODE_BIGINT_MIN, param: BigInt(value) }
  );
};

BigIntShape.prototype.max = function (value, issueOptions) {
  return this.addOperation(
    (value, param, options) => {
      if (value <= param) {
        return null;
      }
      return [createIssue(CODE_BIGINT_MAX, value, MESSAGE_BIGINT_MAX, param, options, issueOptions)];
    },
    { type: CODE_BIGINT_MAX, param: BigInt(value) }
  );
};

BigIntShape.prototype.multipleOf = function (divisor, issueOptions) {
  return this.addOperation(
    (value, param, options) => {
      // Division by zero throws a RangeError
      if (param !== 0n && value % param === 0n) {
        return null;
      }
      return [createIssue(CODE_BIGINT_MULTIPLE_OF, value, MESSAGE_BIGINT_MULTIPLE_OF, param, options, issueOptions)];
    },
    { type: CODE_BIGINT_MULTIPLE_OF, param: BigInt(divisor) }
  );
};
