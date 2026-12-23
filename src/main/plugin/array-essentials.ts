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

import {
  CODE_ARRAY_INCLUDES,
  CODE_ARRAY_MAX,
  CODE_ARRAY_MIN,
  MESSAGE_ARRAY_INCLUDES,
  MESSAGE_ARRAY_MAX,
  MESSAGE_ARRAY_MIN,
} from '../constants.js';
import { ArrayShape } from '../shape/ArrayShape.js';
import { AnyShape, Shape } from '../shape/Shape.js';
import { IssueOptions, Message } from '../types.js';
import { createIssue } from '../utils.js';

declare module '../core.js' {
  export interface ArrayShape<HeadShapes extends readonly AnyShape[], RestShape extends AnyShape | null> {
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

ArrayShape.prototype.min = function (length, issueOptions) {
  return this.addOperation(
    (value, param, options) => {
      if (value.length >= param) {
        return null;
      }
      return [createIssue(CODE_ARRAY_MIN, value, MESSAGE_ARRAY_MIN, param, options, issueOptions)];
    },
    { type: CODE_ARRAY_MIN, param: length }
  );
};

ArrayShape.prototype.max = function (length, issueOptions) {
  return this.addOperation(
    (value, param, options) => {
      if (value.length <= param) {
        return null;
      }
      return [createIssue(CODE_ARRAY_MAX, value, MESSAGE_ARRAY_MAX, param, options, issueOptions)];
    },
    { type: CODE_ARRAY_MAX, param: length }
  );
};

ArrayShape.prototype.nonEmpty = function (issueOptions) {
  return this.min(1, issueOptions);
};

ArrayShape.prototype.includes = function (value, issueOptions) {
  if (!(value instanceof Shape)) {
    return this.addOperation(
      (value, param, options) => {
        if (value.includes(param)) {
          return null;
        }
        return [createIssue(CODE_ARRAY_INCLUDES, value, MESSAGE_ARRAY_INCLUDES, param, options, issueOptions)];
      },
      { type: CODE_ARRAY_INCLUDES, param: value }
    );
  }

  if (value.isAsync) {
    return this.addAsyncOperation(
      async (value, param, options) => {
        for (let i = 0; i < value.length; ++i) {
          if ((await param.tryAsync(value[i], options)).ok) {
            return null;
          }
        }
        return [createIssue(CODE_ARRAY_INCLUDES, value, MESSAGE_ARRAY_INCLUDES, param, options, issueOptions)];
      },
      { type: CODE_ARRAY_INCLUDES, param: value }
    );
  }

  return this.addOperation(
    (value, param, options) => {
      for (let i = 0; i < value.length; ++i) {
        if (param.try(value[i], options).ok) {
          return null;
        }
      }
      return [createIssue(CODE_ARRAY_INCLUDES, value, MESSAGE_ARRAY_INCLUDES, param, options, issueOptions)];
    },
    { type: CODE_ARRAY_INCLUDES, param: value }
  );
};
