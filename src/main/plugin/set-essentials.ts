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
import { CODE_SET_MAX, CODE_SET_MIN, MESSAGE_SET_MAX, MESSAGE_SET_MIN } from '../constants.ts';
import { addCheckOperation } from '../internal/shapes.ts';
import { SetShape } from '../shape/SetShape.ts';
import type { AnyShape } from '../shape/Shape.ts';
import type { IssueOptions, Message } from '../types.ts';

declare module '../core.ts' {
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
