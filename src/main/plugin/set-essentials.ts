/**
 * The plugin that enhances {@link core!SetShape SetShape} with additional methods.
 *
 * ```ts
 * import * as d from 'doubter/core';
 * import 'doubter/plugin/set-essentials';
 *
 * d.set(d.string()).size(5);
 * ```
 *
 * @module plugin/set-essentials
 */
import { CODE_SET_MAX, CODE_SET_MIN, MESSAGE_SET_MAX, MESSAGE_SET_MIN } from '../constants.js';
import { addCheckOperation } from '../internal/shapes.js';
import { SetShape } from '../shape/SetShape.js';
import { AnyShape } from '../shape/Shape.js';
import { IssueOptions, Message } from '../types.js';

declare module '../core.js' {
  export interface SetShape<TValueShape extends AnyShape> {
    /**
     * Constrains the set size.
     *
     * @param size The exact set size.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/set-essentials! plugin/set-essentials}
     */
    size(size: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the minimum set size.
     *
     * @param size The minimum set size.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/set-essentials! plugin/set-essentials}
     */
    min(size: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the maximum set size.
     *
     * @param size The maximum set size.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/set-essentials! plugin/set-essentials}
     */
    max(size: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the {@link Set} to contain at least one element.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/set-essentials! plugin/set-essentials}
     */
    nonEmpty(options?: IssueOptions | Message): this;
  }
}

SetShape.prototype.size = function (size, issueOptions) {
  return this.min(size, issueOptions).max(size, issueOptions);
};

SetShape.prototype.min = function (param, issueOptions) {
  return addCheckOperation(this, CODE_SET_MIN, MESSAGE_SET_MIN, param, issueOptions, value => value.size >= param);
};

SetShape.prototype.max = function (param, issueOptions) {
  return addCheckOperation(this, CODE_SET_MAX, MESSAGE_SET_MAX, param, issueOptions, value => value.size <= param);
};

SetShape.prototype.nonEmpty = function (issueOptions) {
  return this.min(1, issueOptions);
};
