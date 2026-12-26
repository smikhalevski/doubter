/**
 * The plugin that enables [Standard Schema](https://github.com/standard-schema/standard-schema#readme) support.
 *
 * ```ts
 * import * as d from 'doubter/core';
 * import 'doubter/plugin/standard-schema';
 *
 * d.array()['~standard'].validate(['hello']);
 * ```
 *
 * @module plugin/standard-schema
 */

import { defineReadonlyProperty } from '../internal/objects.ts';
import { Shape } from '../shape/Shape.ts';
import type { StandardSchemaV1 } from '../vendor/standard-schema.ts';

declare module '../core.ts' {
  export interface Shape<TInputValue, TOutputValue> extends StandardSchemaV1<TInputValue, TOutputValue> {
    /**
     * The Standard Schema properties.
     *
     * @plugin {@link plugin/standard-schema! plugin/standard-schema}
     */
    readonly '~standard': StandardSchemaV1.Props<TInputValue, TOutputValue>;
  }
}

Object.defineProperty(Shape.prototype, '~standard', {
  get(this: Shape) {
    const validate = this.isAsync ? this.tryAsync : this.try;

    return defineReadonlyProperty(this, '~standard', {
      vendor: 'doubter',
      version: 1,

      validate(value: unknown, options?: StandardSchemaV1.Options | undefined) {
        return validate(value, options?.libraryOptions);
      },
    });
  },
});
