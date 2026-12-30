/**
 * The type of a JSON value.
 *
 * @group Other
 */
export type JSONSchemaType =
  | 'array'
  | 'boolean'
  | 'integer'
  | 'null'
  | 'number'
  | 'object'
  | 'string'
  // Allows schemas that are imported from JSON files, since their literals are widened
  | (string & {});

/**
 * A [JSON Schema](https://json-schema.org) of any supported dialect. Custom keywords are allowed.
 *
 * @group Other
 */
export interface JSONSchema {
  $schema?: string;
  $ref?: string;
  $defs?: Record<string, JSONSchema | boolean>;
  definitions?: Record<string, JSONSchema | boolean>;

  // Annotations
  title?: string;
  description?: string;
  default?: any;
  examples?: readonly any[];
  deprecated?: boolean;
  readOnly?: boolean;
  writeOnly?: boolean;

  // Any type
  type?: JSONSchemaType | readonly JSONSchemaType[];
  nullable?: boolean;
  enum?: readonly any[];
  const?: any;
  allOf?: ReadonlyArray<JSONSchema | boolean>;
  anyOf?: ReadonlyArray<JSONSchema | boolean>;
  oneOf?: ReadonlyArray<JSONSchema | boolean>;
  not?: JSONSchema | boolean;
  if?: JSONSchema | boolean;
  then?: JSONSchema | boolean;
  else?: JSONSchema | boolean;

  // Strings
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  format?: string;

  // Numbers
  minimum?: number;
  maximum?: number;
  exclusiveMinimum?: number | boolean;
  exclusiveMaximum?: number | boolean;
  multipleOf?: number;

  // Arrays
  items?: JSONSchema | boolean | ReadonlyArray<JSONSchema | boolean>;
  prefixItems?: ReadonlyArray<JSONSchema | boolean>;
  additionalItems?: JSONSchema | boolean;
  minItems?: number;
  maxItems?: number;
  uniqueItems?: boolean;
  contains?: JSONSchema | boolean;
  minContains?: number;
  maxContains?: number;

  // Objects
  properties?: Record<string, JSONSchema | boolean>;
  required?: readonly string[];
  additionalProperties?: JSONSchema | boolean;
  patternProperties?: Record<string, JSONSchema | boolean>;
  propertyNames?: JSONSchema | boolean;
  minProperties?: number;
  maxProperties?: number;
  dependencies?: Record<string, JSONSchema | boolean | readonly string[]>;
  dependentRequired?: Record<string, readonly string[]>;
  dependentSchemas?: Record<string, JSONSchema | boolean>;

  [keyword: string]: any;
}
