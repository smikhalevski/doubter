/**
 * The module with functions that convert shapes to [JSON Schema](https://json-schema.org) and back.
 *
 * ```ts
 * import * as d from 'doubter/core';
 * import { fromJSONSchema, toJSONSchema } from 'doubter/json-schema';
 *
 * toJSONSchema(d.array(d.string()));
 *
 * fromJSONSchema({ type: 'string' }).parse('Mars');
 * ```
 *
 * @module json-schema
 */

export { fromJSONSchema } from './json-schema/fromJSONSchema.ts';
export type { JSONSchemaDialect, ToJSONSchemaOptions } from './json-schema/toJSONSchema.ts';
export { toJSONSchema, UnrepresentableError } from './json-schema/toJSONSchema.ts';
export type { JSONSchema, JSONSchemaType } from './json-schema/types.ts';
