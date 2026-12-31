/**
 * The plugin that enhances {@link core!ArrayShape ArrayShape} with additional methods.
 *
 * ```ts
 * import * as d from 'doubter/core';
 * import 'doubter/plugin/array-essentials';
 *
 * d.array().nonEmpty();
 * ```
 *
 * @module plugin/array-essentials
 */

import { NEVER } from '../coerce/never.ts';
import {
  CODE_ARRAY_INCLUDES,
  CODE_ARRAY_MAX,
  CODE_ARRAY_MIN,
  MESSAGE_ARRAY_INCLUDES,
  MESSAGE_ARRAY_MAX,
  MESSAGE_ARRAY_MIN,
} from '../constants.ts';
import { addCheckOperation, defaultParseOptions, singleIssueParseOptions } from '../internal/shapes.ts';
import { ArrayShape } from '../shape/ArrayShape.ts';
import type { AnyShape } from '../shape/Shape.ts';
import { Shape } from '../shape/Shape.ts';
import type { IssueOptions, Message, OperationCallback, Result } from '../types.ts';
import { createIssue } from '../utils.ts';

declare module '../core.ts' {
  export interface ArrayShape<THeadShapes extends readonly AnyShape[], TRestShape extends AnyShape | null> {
    /**
     * Constrains the array length.
     *
     * @param length The exact array length.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/array-essentials! plugin/array-essentials}
     */
    length(length: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the minimum array length.
     *
     * @param length The minimum array length.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/array-essentials! plugin/array-essentials}
     */
    min(length: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the maximum array length.
     *
     * @param length The maximum array length.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/array-essentials! plugin/array-essentials}
     */
    max(length: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the array length to be at least one element.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/array-essentials! plugin/array-essentials}
     */
    nonEmpty(options?: IssueOptions | Message): this;

    /**
     * Requires an array to contain at least one element that conforms the given shape.
     *
     * @param value The shape of the required element or its literal value.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/array-essentials! plugin/array-essentials}
     */
    includes(value: AnyShape | any, options?: IssueOptions | Message): this;
  }
}

ArrayShape.prototype.length = function (length, issueOptions) {
  return this.min(length, issueOptions).max(length, issueOptions);
};

ArrayShape.prototype.min = function (param, issueOptions) {
  return addCheckOperation(
    this,
    CODE_ARRAY_MIN,
    MESSAGE_ARRAY_MIN,
    param,
    issueOptions,
    value => value.length >= param
  );
};

ArrayShape.prototype.max = function (param, issueOptions) {
  return addCheckOperation(
    this,
    CODE_ARRAY_MAX,
    MESSAGE_ARRAY_MAX,
    param,
    issueOptions,
    value => value.length <= param
  );
};

ArrayShape.prototype.nonEmpty = function (issueOptions) {
  return this.min(1, issueOptions);
};

ArrayShape.prototype.includes = function (param, issueOptions) {
  if (!(param instanceof Shape)) {
    return addCheckOperation(this, CODE_ARRAY_INCLUDES, MESSAGE_ARRAY_INCLUDES, param, issueOptions, value =>
      value.includes(param)
    );
  }

  if (param.isAsync) {
    const callback: OperationCallback<Promise<Result>, unknown[], Shape> = async (value, param, options) => {
      // Issues of elements aren't used, so one is enough
      const paramOptions = options === defaultParseOptions ? singleIssueParseOptions : options;

      for (let i = 0; i < value.length; ++i) {
        if ((await param.parseOrDefaultAsync(value[i], NEVER, paramOptions)) !== NEVER) {
          return null;
        }
      }

      return [createIssue(CODE_ARRAY_INCLUDES, value, MESSAGE_ARRAY_INCLUDES, param, options, issueOptions)];
    };

    return this['_addOperation']({ type: CODE_ARRAY_INCLUDES, param, isAsync: true, tolerance: 'auto', callback });
  }

  const callback: OperationCallback<Result, unknown[], Shape> = (value, param, options) => {
    const paramOptions = options === defaultParseOptions ? singleIssueParseOptions : options;

    for (let i = 0; i < value.length; ++i) {
      if (param.parseOrDefault(value[i], NEVER, paramOptions) !== NEVER) {
        return null;
      }
    }

    return [createIssue(CODE_ARRAY_INCLUDES, value, MESSAGE_ARRAY_INCLUDES, param, options, issueOptions)];
  };

  return this['_addOperation']({ type: CODE_ARRAY_INCLUDES, param, isAsync: false, tolerance: 'auto', callback });
};
