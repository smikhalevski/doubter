/**
 * The plugin that enhances {@link core!StringShape StringShape} with additional methods.
 *
 * ```ts
 * import * as d from 'doubter/core';
 * import 'doubter/plugin/string-essentials';
 *
 * d.string().min(5);
 * ```
 *
 * @module plugin/string-essentials
 */

import {
  CODE_STRING_ENDS_WITH,
  CODE_STRING_INCLUDES,
  CODE_STRING_MAX,
  CODE_STRING_MIN,
  CODE_STRING_NON_BLANK,
  CODE_STRING_REGEX,
  CODE_STRING_STARTS_WITH,
  CODE_STRING_URL,
  MESSAGE_STRING_ENDS_WITH,
  MESSAGE_STRING_INCLUDES,
  MESSAGE_STRING_MAX,
  MESSAGE_STRING_MIN,
  MESSAGE_STRING_NON_BLANK,
  MESSAGE_STRING_REGEX,
  MESSAGE_STRING_STARTS_WITH,
  MESSAGE_STRING_URL,
} from '../constants.ts';
import { addCheckOperation } from '../internal/shapes.ts';
import { StringShape } from '../shape/StringShape.ts';
import type { IssueOptions, Message } from '../types.ts';

declare module '../core.ts' {
  export interface StringShape {
    /**
     * The shortcut to apply both {@link StringShape.min} and {@link StringShape.max} constraints.
     *
     * @param length The exact length a string must have.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/string-essentials! plugin/string-essentials}
     */
    length(length: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the string length to be greater than or equal to the length.
     *
     * @param length The minimum string length.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/string-essentials! plugin/string-essentials}
     */
    min(length: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the string length to be less than or equal to the length.
     *
     * @param length The maximum string length.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/string-essentials! plugin/string-essentials}
     */
    max(length: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the string to match a regexp.
     *
     * @param re The regular expression that the string must conform.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/string-essentials! plugin/string-essentials}
     */
    regex(re: RegExp, options?: IssueOptions | Message): this;

    /**
     * Checks that the string includes a substring.
     *
     * @param value The substring to look for.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/string-essentials! plugin/string-essentials}
     */
    includes(value: string, options?: IssueOptions | Message): this;

    /**
     * Checks that the string starts with a substring.
     *
     * @param value The substring to look for.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/string-essentials! plugin/string-essentials}
     */
    startsWith(value: string, options?: IssueOptions | Message): this;

    /**
     * Checks that the string ends with a substring.
     *
     * @param value The substring to look for.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/string-essentials! plugin/string-essentials}
     */
    endsWith(value: string, options?: IssueOptions | Message): this;

    /**
     * Checks that the string doesn't consist of whitespace characters only.
     *
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/string-essentials! plugin/string-essentials}
     */
    nonBlank(options?: IssueOptions | Message): this;

    /**
     * Checks that the string has at least one character.
     *
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/string-essentials! plugin/string-essentials}
     */
    nonEmpty(options?: IssueOptions | Message): this;

    /**
     * Checks that the string can be parsed as a {@link URL}.
     *
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/string-essentials! plugin/string-essentials}
     */
    url(options?: IssueOptions | Message): this;

    /**
     * Trims the output string.
     *
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/string-essentials! plugin/string-essentials}
     */
    trim(): this;

    /**
     * Converts string to lower case.
     *
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/string-essentials! plugin/string-essentials}
     */
    toLowerCase(): this;

    /**
     * Converts string to upper case.
     *
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/string-essentials! plugin/string-essentials}
     */
    toUpperCase(): this;
  }
}

StringShape.prototype.length = function (length, issueOptions) {
  return this.min(length, issueOptions).max(length, issueOptions);
};

StringShape.prototype.min = function (param, issueOptions) {
  return addCheckOperation(
    this,
    CODE_STRING_MIN,
    MESSAGE_STRING_MIN,
    param,
    issueOptions,
    value => value.length >= param
  );
};

StringShape.prototype.max = function (param, issueOptions) {
  return addCheckOperation(
    this,
    CODE_STRING_MAX,
    MESSAGE_STRING_MAX,
    param,
    issueOptions,
    value => value.length <= param
  );
};

StringShape.prototype.regex = function (param, issueOptions) {
  return addCheckOperation(this, CODE_STRING_REGEX, MESSAGE_STRING_REGEX, param, issueOptions, value => {
    // Global and sticky regular expressions are stateful
    param.lastIndex = 0;

    return param.test(value);
  });
};

StringShape.prototype.includes = function (param, issueOptions) {
  return addCheckOperation(this, CODE_STRING_INCLUDES, MESSAGE_STRING_INCLUDES, param, issueOptions, value =>
    value.includes(param)
  );
};

StringShape.prototype.startsWith = function (param, issueOptions) {
  return addCheckOperation(this, CODE_STRING_STARTS_WITH, MESSAGE_STRING_STARTS_WITH, param, issueOptions, value =>
    value.startsWith(param)
  );
};

StringShape.prototype.endsWith = function (param, issueOptions) {
  return addCheckOperation(this, CODE_STRING_ENDS_WITH, MESSAGE_STRING_ENDS_WITH, param, issueOptions, value =>
    value.endsWith(param)
  );
};

StringShape.prototype.nonBlank = function (issueOptions) {
  return addCheckOperation(
    this,
    CODE_STRING_NON_BLANK,
    MESSAGE_STRING_NON_BLANK,
    undefined,
    issueOptions,
    value => value.trim().length !== 0
  );
};

StringShape.prototype.nonEmpty = function (issueOptions) {
  return this.min(1, issueOptions);
};

StringShape.prototype.url = function (issueOptions) {
  return addCheckOperation(this, CODE_STRING_URL, MESSAGE_STRING_URL, undefined, issueOptions, value =>
    URL.canParse(value)
  );
};

StringShape.prototype.trim = function () {
  return this.alter(value => value.trim(), { type: 'string.trim' });
};

StringShape.prototype.toLowerCase = function () {
  return this.alter(value => value.toLowerCase(), { type: 'string.toLowerCase' });
};

StringShape.prototype.toUpperCase = function () {
  return this.alter(value => value.toUpperCase(), { type: 'string.toUpperCase' });
};
