import {
  CODE_ARRAY_INCLUDES,
  CODE_ARRAY_MAX,
  CODE_ARRAY_MIN,
  CODE_BIGINT_GT,
  CODE_BIGINT_GTE,
  CODE_BIGINT_LT,
  CODE_BIGINT_LTE,
  CODE_BIGINT_MULTIPLE_OF,
  CODE_NUMBER_FINITE,
  CODE_NUMBER_GT,
  CODE_NUMBER_GTE,
  CODE_NUMBER_INT,
  CODE_NUMBER_LT,
  CODE_NUMBER_LTE,
  CODE_NUMBER_MULTIPLE_OF,
  CODE_OBJECT_ALL_KEYS,
  CODE_OBJECT_MAX_KEY_COUNT,
  CODE_OBJECT_MIN_KEY_COUNT,
  CODE_OBJECT_NOT_ALL_KEYS,
  CODE_OBJECT_OR_KEYS,
  CODE_OBJECT_OXOR_KEYS,
  CODE_OBJECT_PLAIN,
  CODE_OBJECT_XOR_KEYS,
  CODE_SET_MAX,
  CODE_SET_MIN,
  CODE_STRING_ENDS_WITH,
  CODE_STRING_INCLUDES,
  CODE_STRING_MAX,
  CODE_STRING_MIN,
  CODE_STRING_NON_BLANK,
  CODE_STRING_REGEX,
  CODE_STRING_STARTS_WITH,
  CODE_STRING_URL,
} from '../constants.ts';
import { toArray, unique } from '../internal/arrays.ts';
import { isArray, isEqual, isPlainObject } from '../internal/lang.ts';
import { hasOwn, setProperty } from '../internal/objects.ts';
import { AlterOperation } from '../internal/shapes.ts';
import { ArrayShape } from '../shape/ArrayShape.ts';
import { BigIntShape } from '../shape/BigIntShape.ts';
import { BooleanShape } from '../shape/BooleanShape.ts';
import { ConstShape } from '../shape/ConstShape.ts';
import { DateShape } from '../shape/DateShape.ts';
import { EnumShape } from '../shape/EnumShape.ts';
import { IntersectionShape } from '../shape/IntersectionShape.ts';
import { LazyShape } from '../shape/LazyShape.ts';
import { MapShape } from '../shape/MapShape.ts';
import { NeverShape } from '../shape/NeverShape.ts';
import { NumberShape } from '../shape/NumberShape.ts';
import { ObjectShape } from '../shape/ObjectShape.ts';
import { ReadonlyShape } from '../shape/ReadonlyShape.ts';
import { anyKeyShape, RecordShape } from '../shape/RecordShape.ts';
import { SetShape } from '../shape/SetShape.ts';
import type { AnyShape } from '../shape/Shape.ts';
import { CatchShape, ConvertShape, DenyShape, ExcludeShape, PipeShape, ReplaceShape, Shape } from '../shape/Shape.ts';
import { StringShape } from '../shape/StringShape.ts';
import { UnionShape } from '../shape/UnionShape.ts';
import { Type } from '../Type.ts';
import type { Operation } from '../types.ts';
import type { JSONSchema } from './types.ts';
import { pickAnnotations } from './utils.ts';

/**
 * The dialect of JSON Schema.
 *
 * @see {@link ToJSONSchemaOptions.dialect}
 * @group Other
 */
export type JSONSchemaDialect = 'draft-2020-12' | 'draft-07' | 'draft-04' | 'openapi-3.0';

/**
 * Options of {@link toJSONSchema}.
 *
 * @group Other
 */
export interface ToJSONSchemaOptions {
  /**
   * The dialect of the returned schema.
   *
   * @default "draft-2020-12"
   */
  dialect?: JSONSchemaDialect;

  /**
   * The side of the shape to describe: values that it accepts, or values that it returns.
   *
   * @default "input"
   */
  side?: 'input' | 'output';

  /**
   * The mapping from a name to a shape. The schema refers to these shapes by their name instead of inlining them.
   */
  definitions?: Record<string, AnyShape>;

  /**
   * Returns the schema that replaces the generated one, or `undefined` if the generated schema must be used.
   *
   * @param shape The shape that is being converted.
   * @param schema The generated schema, or `null` if the shape cannot be represented in JSON Schema.
   */
  replacer?: (shape: AnyShape, schema: JSONSchema | null) => JSONSchema | null | undefined | void;
}

/**
 * The schema describes the shape exactly.
 */
const LOSS_NONE = 0;

/**
 * Some checks aren't described, so the schema allows more values than the shape.
 */
const LOSS_INCOMPLETE = 1;

/**
 * The shape changes the value, so checks of the output don't describe the input.
 */
const LOSS_CONVERTED = 2;

/**
 * The schema of a shape.
 */
interface Description {
  schema: JSONSchema;

  /**
   * One of `LOSS_*` levels, the greatest level wins when descriptions are combined.
   */
  loss: number;

  /**
   * `true` if `undefined` is allowed, so the property that has this description isn't required.
   */
  isOptional: boolean;
}

interface Context {
  /**
   * The side of shapes that is described.
   */
  readonly side: 'input' | 'output';

  readonly replacer: ToJSONSchemaOptions['replacer'];

  /**
   * The shape that is described by the whole schema, or `null` if there's no pointer to the whole schema.
   */
  readonly rootShape: AnyShape | null;

  readonly definitionsPointer: string;

  /**
   * Schemas of definitions by their names.
   */
  readonly definitions: Record<string, JSONSchema>;

  /**
   * Names of shapes that have a definition.
   */
  readonly nameMap: Map<AnyShape, string>;

  /**
   * Descriptions of shapes that have a definition, or `null` if a shape is being described.
   */
  readonly descriptionMap: Map<AnyShape, Description | null>;

  /**
   * The context that describes the input if this one describes the output, or `null` if it wasn't needed yet.
   */
  inputContext: Context | null;

  /**
   * Returns the name that isn't used by other definitions.
   */
  generateName(): string;
}

/**
 * An error thrown if a shape cannot be represented in JSON Schema. Use {@link ToJSONSchemaOptions.replacer} to provide
 * the schema for such a shape.
 *
 * @group Other
 */
export class UnrepresentableError extends Error {
  /**
   * The shape that cannot be represented in JSON Schema.
   */
  shape: AnyShape;

  /**
   * Creates a new {@link UnrepresentableError} instance.
   *
   * @param shape The shape that cannot be represented in JSON Schema.
   */
  constructor(shape: AnyShape) {
    super(shape.constructor.name + ' cannot be represented in JSON Schema, use the replacer option');

    this.shape = shape;
  }
}

UnrepresentableError.prototype.name = 'UnrepresentableError';

const dialects: Record<JSONSchemaDialect, { uri?: string; definitionsPointer: string }> = {
  'draft-2020-12': { uri: 'https://json-schema.org/draft/2020-12/schema', definitionsPointer: '#/$defs/' },
  'draft-07': { uri: 'http://json-schema.org/draft-07/schema#', definitionsPointer: '#/definitions/' },
  'draft-04': { uri: 'http://json-schema.org/draft-04/schema#', definitionsPointer: '#/definitions/' },
  'openapi-3.0': { definitionsPointer: '#/components/schemas/' },
};

/**
 * Keywords of checks that limit a value from below.
 */
const lowerLimitKeywords: Record<string, string> = {
  [CODE_ARRAY_MIN]: 'minItems',
  [CODE_BIGINT_GT]: 'exclusiveMinimum',
  [CODE_BIGINT_GTE]: 'minimum',
  [CODE_NUMBER_GT]: 'exclusiveMinimum',
  [CODE_NUMBER_GTE]: 'minimum',
  [CODE_OBJECT_MIN_KEY_COUNT]: 'minProperties',
  [CODE_SET_MIN]: 'minItems',
  [CODE_STRING_MIN]: 'minLength',
};

/**
 * Keywords of checks that limit a value from above.
 */
const upperLimitKeywords: Record<string, string> = {
  [CODE_ARRAY_MAX]: 'maxItems',
  [CODE_BIGINT_LT]: 'exclusiveMaximum',
  [CODE_BIGINT_LTE]: 'maximum',
  [CODE_NUMBER_LT]: 'exclusiveMaximum',
  [CODE_NUMBER_LTE]: 'maximum',
  [CODE_OBJECT_MAX_KEY_COUNT]: 'maxProperties',
  [CODE_SET_MAX]: 'maxItems',
  [CODE_STRING_MAX]: 'maxLength',
};

/**
 * Alterations that don't change a normalized value, so checks that follow them describe a normalized input.
 */
const normalizations: readonly unknown[] = ['string.trim', 'string.toLowerCase', 'string.toUpperCase'];

/**
 * Keywords that have a schema or an array of schemas as a value.
 */
const schemaKeywords: readonly string[] = [
  'additionalProperties',
  'allOf',
  'anyOf',
  'contains',
  'items',
  'not',
  'oneOf',
  'prefixItems',
  'propertyNames',
];

/**
 * Converts the shape to JSON Schema.
 *
 * Checks that JSON Schema doesn't support, such as custom refinements, aren't described.
 *
 * @param shape The shape to convert.
 * @param options Conversion options.
 * @returns The schema that describes the shape.
 * @throws {@link UnrepresentableError} if the shape cannot be represented in JSON Schema.
 */
export function toJSONSchema(shape: AnyShape, options: ToJSONSchemaOptions = {}): JSONSchema {
  const { dialect = 'draft-2020-12', side = 'input', definitions: namedShapes = {}, replacer } = options;

  if (!hasOwn(dialects, dialect)) {
    throw new Error('Unknown JSON Schema dialect: ' + dialect);
  }

  const { uri, definitionsPointer } = dialects[dialect];
  const definitionNames = Object.keys(namedShapes);
  const nameMap = new Map<AnyShape, string>();

  for (let i = 0; i < definitionNames.length; ++i) {
    const namedShape = namedShapes[definitionNames[i]];

    if (!nameMap.has(namedShape)) {
      nameMap.set(namedShape, definitionNames[i]);
    }
  }

  let generatedNameCount = 0;

  const context: Context = {
    side,
    replacer,
    // An OpenAPI schema is a part of a larger document, so there's no pointer to its root
    rootShape: dialect === 'openapi-3.0' || nameMap.has(shape) ? null : shape,
    definitionsPointer,
    definitions: {},
    nameMap,
    descriptionMap: new Map(),
    inputContext: null,

    generateName() {
      const name = 'Shape' + ++generatedNameCount;

      return hasOwn(namedShapes, name) ? context.generateName() : name;
    },
  };

  for (let i = 0; i < definitionNames.length; ++i) {
    const { schema } = describeShape(namedShapes[definitionNames[i]], context);

    if (!hasOwn(context.definitions, definitionNames[i])) {
      // The same shape has another name
      setProperty(context.definitions, definitionNames[i], schema);
    }
  }

  const description = context.rootShape === null ? describeShape(shape, context) : describeInline(shape, context);

  const schema: JSONSchema = uri === undefined ? {} : { $schema: uri };

  Object.assign(schema, adaptSchema(description.schema, dialect));

  if (Object.keys(context.definitions).length === 0) {
    return schema;
  }

  const definitions = mapValues(context.definitions, schema => adaptSchema(schema, dialect));

  if (dialect === 'openapi-3.0') {
    schema.components = { schemas: definitions };
    return schema;
  }

  if (dialect === 'draft-2020-12') {
    schema.$defs = definitions;
    return schema;
  }

  schema.definitions = definitions;
  return schema;
}

/**
 * Describes the shape, or refers to its definition if there's one.
 */
function describeShape(shape: AnyShape, context: Context): Description {
  const { definitions, nameMap, descriptionMap } = context;

  let description = descriptionMap.get(shape);

  if (description !== undefined || shape === context.rootShape) {
    return describeReference(shape, description || null, context);
  }

  descriptionMap.set(shape, null);

  try {
    description = describeInline(shape, context);
  } finally {
    descriptionMap.delete(shape);
  }

  const name = nameMap.get(shape);

  if (name === undefined) {
    return description;
  }

  descriptionMap.set(shape, description);
  setProperty(definitions, name, description.schema);

  return describeReference(shape, description, context);
}

/**
 * Describes the shape with a reference. The description is `null` if the shape is being described, so it refers to
 * itself.
 */
function describeReference(shape: AnyShape, description: Description | null, context: Context): Description {
  const schema = { $ref: getPointer(shape, context) };

  if (description === null) {
    return createDescription(schema, LOSS_NONE, shape.accepts(undefined));
  }

  return createDescription(schema, description.loss, description.isOptional);
}

function getPointer(shape: AnyShape, context: Context): string {
  const { nameMap } = context;

  if (shape === context.rootShape) {
    return '#';
  }

  let name = nameMap.get(shape);

  if (name === undefined) {
    name = context.generateName();
    nameMap.set(shape, name);
  }

  // Reserved characters of a JSON pointer are escaped first, since the pointer is a URI fragment
  return context.definitionsPointer + encodeURIComponent(name.replace(/~/g, '~0').replace(/\//g, '~1'));
}

/**
 * Describes the type of the shape, its operations and annotations.
 */
function describeInline(shape: AnyShape, context: Context): Description {
  const annotations = pickAnnotations(shape.annotations);

  let description;
  try {
    description = describeType(shape, context);
    describeOperations(description, shape.operations, context);
  } catch (error) {
    const schema = error instanceof UnrepresentableError && context.replacer?.(shape, null);

    if (!schema) {
      throw error;
    }

    return createDescription({ ...annotations, ...schema }, LOSS_CONVERTED, shape.accepts(undefined));
  }

  Object.assign(description.schema, annotations);

  const schema = context.replacer?.(shape, description.schema);

  if (!schema || schema === description.schema) {
    return description;
  }

  return createDescription({ ...schema }, LOSS_CONVERTED, description.isOptional);
}

function createDescription(schema: JSONSchema, loss = LOSS_NONE, isOptional = false): Description {
  return { schema, loss, isOptional };
}

/**
 * Describes the child shape and adds its loss to the description of the parent.
 */
function describeChild(description: Description, shape: AnyShape, context: Context): Description {
  const childDescription = describeShape(shape, context);

  description.loss = Math.max(description.loss, childDescription.loss);

  return childDescription;
}

function describeType(shape: AnyShape, context: Context): Description {
  if (shape instanceof StringShape) {
    return createDescription({ type: 'string' }, getCoercionLoss(shape));
  }
  if (shape instanceof NumberShape) {
    return createDescription({ type: 'number' }, getCoercionLoss(shape));
  }
  if (shape instanceof BooleanShape) {
    return createDescription({ type: 'boolean' }, getCoercionLoss(shape));
  }
  if (shape instanceof ConstShape) {
    return describeValues(shape, [shape.value]);
  }
  if (shape instanceof EnumShape) {
    return describeValues(shape, shape.values);
  }
  if (shape instanceof ObjectShape) {
    return describeObject(shape, context);
  }
  if (shape instanceof RecordShape) {
    return describeRecord(shape, context);
  }
  if (shape instanceof ArrayShape) {
    return describeArray(shape.headShapes, shape.restShape, getCoercionLoss(shape), context);
  }
  if (shape instanceof UnionShape) {
    return describeUnion(shape, context);
  }
  if (shape instanceof IntersectionShape) {
    return describeIntersection(shape, context);
  }
  if (shape instanceof LazyShape) {
    return describeShape(shape.providedShape, context);
  }
  if (shape instanceof ReadonlyShape) {
    return describeShape(shape.baseShape, context);
  }
  if (shape instanceof PipeShape) {
    const { schema, isOptional } = describeShape(
      context.side === 'input' ? shape.inputShape : shape.outputShape,
      context
    );

    return createDescription(schema, LOSS_CONVERTED, isOptional);
  }
  if (shape instanceof ReplaceShape) {
    return describeReplace(shape, context);
  }
  if (shape instanceof DenyShape) {
    return describeDeny(shape, context);
  }
  if (shape instanceof ExcludeShape) {
    return describeExclude(shape, context);
  }
  if (shape instanceof CatchShape) {
    return describeCatch(shape, context);
  }
  if (shape instanceof NeverShape) {
    return createDescription({ not: {} });
  }
  if (shape.constructor === Shape) {
    return createDescription({}, LOSS_NONE, true);
  }
  if (context.side === 'input') {
    return describeConvertedInput(shape, context);
  }

  throw new UnrepresentableError(shape);
}

/**
 * Describes JSON values that are accepted by a shape that returns something else.
 */
function describeConvertedInput(shape: AnyShape, context: Context): Description {
  if (shape instanceof ConvertShape) {
    return createDescription({}, LOSS_CONVERTED, true);
  }

  if (shape instanceof DateShape && shape.isCoercing) {
    return createDescription({ type: 'string', format: 'date-time' }, LOSS_CONVERTED);
  }

  if (shape instanceof BigIntShape && shape.isCoercing) {
    return createDescription({ type: 'integer' }, LOSS_CONVERTED);
  }

  if (shape instanceof SetShape && shape.isCoercing) {
    const description = describeArray([], shape.valueShape, LOSS_CONVERTED, context);

    description.schema.uniqueItems = true;
    return description;
  }

  if (shape instanceof MapShape && shape.isCoercing) {
    const { schema } = describeArray([shape.keyShape, shape.valueShape], null, LOSS_CONVERTED, context);

    return createDescription({ type: 'array', items: schema }, LOSS_CONVERTED);
  }

  throw new UnrepresentableError(shape);
}

function getCoercionLoss(shape: { isCoercing: boolean }): number {
  return shape.isCoercing ? LOSS_CONVERTED : LOSS_NONE;
}

function describeValues(shape: ConstShape<unknown> | EnumShape<unknown>, values: readonly unknown[]): Description {
  const definedValues = values.filter(value => value !== undefined);

  if (!definedValues.every(isJSONPrimitive)) {
    // Objects and arrays are compared by reference, so JSON values aren't equal to them
    throw new UnrepresentableError(shape);
  }

  return createDescription(
    createValuesSchema(definedValues),
    getCoercionLoss(shape),
    definedValues.length !== values.length
  );
}

function describeObject(shape: ObjectShape<any, any>, context: Context): Description {
  const { keys, valueShapes, restShape, keysMode } = shape;

  const schema: JSONSchema = { type: 'object' };
  const requiredKeys = [];

  // Stripped keys are allowed in the input
  const description = createDescription(schema, keysMode === 'stripped' ? LOSS_CONVERTED : LOSS_NONE);

  if (keys.length !== 0) {
    schema.properties = {};
  }

  for (let i = 0; i < keys.length; ++i) {
    const valueDescription = describeChild(description, valueShapes[i], context);

    setProperty(schema.properties, keys[i], valueDescription.schema);

    if (!valueDescription.isOptional) {
      requiredKeys.push(keys[i]);
    }
  }

  if (requiredKeys.length !== 0) {
    schema.required = requiredKeys;
  }

  if (keysMode === 'exact') {
    schema.additionalProperties = false;
  }

  if (restShape !== null) {
    schema.additionalProperties = describeChild(description, restShape, context).schema;
  }

  return description;
}

function describeRecord(shape: RecordShape<any, any>, context: Context): Description {
  const { keyShape, valueShape } = shape;

  const schema: JSONSchema = { type: 'object' };
  const description = createDescription(schema);

  schema.additionalProperties = describeChild(description, valueShape, context).schema;

  if (keyShape === anyKeyShape) {
    return description;
  }

  const { schema: keySchema } = describeChild(description, keyShape, context);

  if (keySchema.type !== undefined && keySchema.type !== 'string') {
    // Keys are always strings in JSON
    description.loss = LOSS_CONVERTED;
    return description;
  }

  if (!isAny(keySchema) && !hasOnly(keySchema, 'type')) {
    schema.propertyNames = keySchema;
  }

  return description;
}

function describeArray(
  headShapes: readonly AnyShape[],
  restShape: AnyShape | null,
  loss: number,
  context: Context
): Description {
  const schema: JSONSchema = { type: 'array' };
  const description = createDescription(schema, loss);

  if (headShapes.length !== 0) {
    schema.prefixItems = headShapes.map(shape => describeChild(description, shape, context).schema);
    schema.minItems = headShapes.length;
  }

  if (restShape === null) {
    if (headShapes.length === 0) {
      schema.maxItems = 0;
    } else {
      schema.items = false;
    }

    return description;
  }

  const { schema: itemSchema } = describeChild(description, restShape, context);

  if (!isAny(itemSchema)) {
    schema.items = itemSchema;
  }

  return description;
}

function describeUnion(shape: UnionShape<any>, context: Context): Description {
  const { shapes } = shape;

  const description = createDescription({});
  const schemas: JSONSchema[] = [];

  for (let i = 0; i < shapes.length; ++i) {
    const { schema, isOptional } = describeChild(description, shapes[i], context);

    description.isOptional ||= isOptional;

    schemas.push(schema);
  }

  description.schema = uniteSchemas(schemas);

  return description;
}

function describeIntersection(shape: IntersectionShape<any>, context: Context): Description {
  const { shapes } = shape;

  const description = createDescription({}, LOSS_NONE, true);
  const allOf: JSONSchema[] = [];

  for (let i = 0; i < shapes.length; ++i) {
    const { schema, isOptional } = describeChild(description, shapes[i], context);

    description.isOptional &&= isOptional;

    if (!isAny(schema)) {
      allOf.push(schema);
    }
  }

  if (allOf.length !== 0) {
    description.schema = allOf.length === 1 ? allOf[0] : { allOf };
  }

  return description;
}

function describeReplace(shape: ReplaceShape<AnyShape, any, any>, context: Context): Description {
  const { baseShape, inputValue, outputValue } = shape;

  const description = describeShape(baseShape, context);

  if (context.side === 'output') {
    if (inputValue === undefined && description.loss !== LOSS_CONVERTED) {
      description.isOptional = false;
    }

    allowValue(description, shape, outputValue);
  } else if (inputValue === undefined) {
    description.isOptional = true;

    if (isJSONValue(outputValue)) {
      description.schema.default = outputValue;
    }
  } else if (isJSONPrimitive(inputValue)) {
    allowValue(description, shape, inputValue);
  }

  if (!isEqual(inputValue, outputValue)) {
    description.loss = LOSS_CONVERTED;
  }

  return description;
}

function describeDeny(shape: DenyShape<AnyShape, any>, context: Context): Description {
  const { baseShape, deniedValue } = shape;

  const description = describeShape(baseShape, context);

  if (deniedValue === undefined) {
    description.isOptional = false;
  }

  if (isJSONPrimitive(deniedValue)) {
    addKeyword(description.schema, 'not', createValuesSchema([deniedValue]));
  }

  return description;
}

function describeExclude(shape: ExcludeShape<AnyShape, AnyShape>, context: Context): Description {
  const { baseShape, excludedShape } = shape;

  const description = describeShape(baseShape, context);

  // The excluded shape is applied to the output of the base shape
  const excludedDescription =
    context.side === 'output' || description.loss !== LOSS_CONVERTED ? describeInput(excludedShape, context) : null;

  if (excludedDescription === null || excludedDescription.loss !== LOSS_NONE) {
    // The schema that allows more values than the excluded shape would exclude too much
    description.loss = Math.max(description.loss, LOSS_INCOMPLETE);
    return description;
  }

  if (excludedDescription.isOptional) {
    description.isOptional = false;
  }

  if (!isNever(excludedDescription.schema)) {
    addKeyword(description.schema, 'not', excludedDescription.schema);
  }

  return description;
}

function describeCatch(shape: CatchShape<AnyShape, any>, context: Context): Description {
  const { baseShape, fallback } = shape;

  const description = describeShape(baseShape, context);

  if (context.side === 'output') {
    if (typeof fallback === 'function') {
      throw new UnrepresentableError(shape);
    }

    allowValue(description, shape, fallback);
  }

  // Values that aren't described are replaced with the fallback
  description.loss = LOSS_CONVERTED;

  return description;
}

/**
 * Describes the input of the shape that is used in a check, or returns `null` if it cannot be represented.
 */
function describeInput(shape: AnyShape, context: Context): Description | null {
  if (context.side === 'output') {
    // Definitions describe the output, so the input cannot refer to them
    context.inputContext ||= {
      ...context,
      side: 'input',
      rootShape: null,
      nameMap: new Map(),
      descriptionMap: new Map(),
    };

    context = context.inputContext;
  }

  try {
    return describeShape(shape, context);
  } catch (error) {
    if (error instanceof UnrepresentableError) {
      return null;
    }

    throw error;
  }
}

function describeOperations(description: Description, operations: readonly Operation[], context: Context): void {
  if (operations.length === 0) {
    return;
  }

  const typeSchema = { ...description.schema };

  for (let i = 0; i < operations.length; ++i) {
    const operation = operations[i];

    if (!(operation instanceof AlterOperation)) {
      const loss = describeCheck(description, operation, context);

      description.loss = Math.max(description.loss, loss);
      continue;
    }

    description.loss = LOSS_CONVERTED;

    if (context.side === 'output') {
      // The altered value may not conform preceding checks
      description.schema = { ...typeSchema };
      continue;
    }

    if (!normalizations.includes(operation.type)) {
      // The altered value is described by following checks
      return;
    }
  }
}

/**
 * Adds keywords that describe the check to the schema.
 *
 * @returns {@link LOSS_NONE} or {@link LOSS_INCOMPLETE}.
 */
function describeCheck(description: Description, operation: Operation, context: Context): number {
  const { schema } = description;
  const { type, param } = operation;

  if (hasOwn(lowerLimitKeywords, type)) {
    return addLimit(schema, lowerLimitKeywords[type], Number(param), Math.max);
  }
  if (hasOwn(upperLimitKeywords, type)) {
    return addLimit(schema, upperLimitKeywords[type], Number(param), Math.min);
  }

  switch (type) {
    case CODE_NUMBER_FINITE:
    case CODE_OBJECT_PLAIN:
      // All JSON values conform these checks
      break;

    case CODE_NUMBER_INT:
      schema.type = 'integer';
      break;

    case CODE_BIGINT_MULTIPLE_OF:
    case CODE_NUMBER_MULTIPLE_OF:
      addKeyword(schema, 'multipleOf', Math.abs(Number(param)));
      break;

    case CODE_STRING_REGEX:
      if (param.ignoreCase || param.multiline || param.dotAll || param.sticky || param.flags.includes('v')) {
        // Patterns don't have flags
        return LOSS_INCOMPLETE;
      }

      addKeyword(schema, 'pattern', param.source);
      break;

    case CODE_STRING_INCLUDES:
      addKeyword(schema, 'pattern', escapePattern(param));
      break;

    case CODE_STRING_STARTS_WITH:
      addKeyword(schema, 'pattern', '^' + escapePattern(param));
      break;

    case CODE_STRING_ENDS_WITH:
      addKeyword(schema, 'pattern', escapePattern(param) + '$');
      break;

    case CODE_STRING_NON_BLANK:
      addKeyword(schema, 'pattern', '\\S');
      break;

    case CODE_STRING_URL:
      addKeyword(schema, 'format', 'uri');
      return LOSS_INCOMPLETE;

    case CODE_ARRAY_INCLUDES:
      return describeIncludes(description, param, context);

    case CODE_OBJECT_ALL_KEYS:
      addKeyword(schema, 'anyOf', [{ required: param.slice(0) }, createNoKeysSchema(param)]);
      break;

    case CODE_OBJECT_NOT_ALL_KEYS:
      addKeyword(schema, 'not', { required: param.slice(0) });
      break;

    case CODE_OBJECT_OR_KEYS:
      addKeyword(schema, 'anyOf', createKeySchemas(param));
      break;

    case CODE_OBJECT_XOR_KEYS:
      addKeyword(schema, 'oneOf', createKeySchemas(param));
      break;

    case CODE_OBJECT_OXOR_KEYS:
      addKeyword(schema, 'oneOf', createKeySchemas(param).concat(createNoKeysSchema(param)));
      break;

    default:
      return LOSS_INCOMPLETE;
  }

  return LOSS_NONE;
}

function describeIncludes(description: Description, param: unknown, context: Context): number {
  if (context.side === 'input' && description.loss === LOSS_CONVERTED) {
    // Items are converted before the check is applied
    return LOSS_INCOMPLETE;
  }

  if (isJSONPrimitive(param)) {
    addKeyword(description.schema, 'contains', createValuesSchema([param]));
    return LOSS_NONE;
  }

  const itemDescription = param instanceof Shape ? describeInput(param, context) : null;

  if (itemDescription === null || itemDescription.loss === LOSS_CONVERTED) {
    return LOSS_INCOMPLETE;
  }

  addKeyword(description.schema, 'contains', itemDescription.schema);

  return itemDescription.loss;
}

/**
 * Returns schemas each of which requires one of the given keys.
 */
function createKeySchemas(keys: readonly string[]): JSONSchema[] {
  return keys.map(key => ({ required: [key] }));
}

function createNoKeysSchema(keys: readonly string[]): JSONSchema {
  return { not: { anyOf: createKeySchemas(keys) } };
}

/**
 * Adds the keyword to the schema, and preserves the keyword with the same name if there's one.
 */
function addKeyword(schema: JSONSchema, keyword: string, value: unknown): void {
  if (schema[keyword] === undefined) {
    schema[keyword] = value;
  } else {
    schema.allOf = [...(schema.allOf || []), { [keyword]: value }];
  }
}

/**
 * Adds the keyword to the schema, or updates the keyword with the same name if there's one.
 *
 * @returns {@link LOSS_NONE} or {@link LOSS_INCOMPLETE}.
 */
function addLimit(
  schema: JSONSchema,
  keyword: string,
  limit: number,
  pickLimit: (a: number, b: number) => number
): number {
  if (!Number.isFinite(limit)) {
    return LOSS_INCOMPLETE;
  }

  schema[keyword] = schema[keyword] === undefined ? limit : pickLimit(schema[keyword], limit);
  return LOSS_NONE;
}

function escapePattern(str: string): string {
  return str.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&');
}

/**
 * Adds the value that the shape allows along with values of its base shape to the description of the base shape.
 */
function allowValue(
  description: Description,
  shape: ReplaceShape<AnyShape, any, any> | CatchShape<AnyShape, any>,
  value: unknown
): void {
  if (value === undefined) {
    description.isOptional = true;
    return;
  }

  if (isJSONValue(value)) {
    if (!isDescribed(description, shape.baseShape, value)) {
      description.schema = uniteSchemas([description.schema, createValuesSchema([value])]);
    }

    return;
  }

  if (!shape.baseShape.accepts(value)) {
    // Otherwise, the schema that was provided for the base shape describes the value as well
    throw new UnrepresentableError(shape);
  }
}

/**
 * Returns `true` if the JSON value conforms the schema of the shape for sure.
 */
function isDescribed(description: Description, shape: AnyShape, value: unknown): boolean {
  const { schema, loss } = description;

  if (loss === LOSS_NONE) {
    // The shape doesn't have user-provided callbacks
    return shape.try(value).ok;
  }

  return (
    hasOnly(schema, 'type') &&
    (schema.type === Type.of(value).name || (schema.type === 'integer' && Number.isInteger(value)))
  );
}

/**
 * Returns the schema that allows values that conform at least one of the given schemas.
 */
function uniteSchemas(schemas: readonly JSONSchema[]): JSONSchema {
  // Unions can be nested
  schemas = schemas.flatMap(schema => (hasOnly(schema, 'anyOf') ? (schema.anyOf as JSONSchema[]) : schema));

  if (schemas.some(isAny)) {
    return {};
  }

  schemas = schemas.filter(schema => !isNever(schema));
  schemas = mergeSchemas(schemas, getOnlyTypes, createTypesSchema);
  schemas = mergeSchemas(schemas, getOnlyValues, createValuesSchema);

  if (schemas.length === 0) {
    return { not: {} };
  }
  if (schemas.length === 1) {
    return schemas[0];
  }

  if (schemas.length === 2) {
    const nullIndex = schemas.findIndex(schema => schema.type === 'null' && hasOnly(schema, 'type'));
    const nullableSchema = nullIndex === -1 ? null : allowNull(schemas[1 - nullIndex]);

    if (nullableSchema !== null) {
      return nullableSchema;
    }
  }

  return { anyOf: schemas };
}

/**
 * Merges schemas that consist of types, or of values, into one that takes the place of the first of them.
 *
 * @param schemas Schemas to merge.
 * @param getItems Returns types or values of the schema, or `null` if the schema has something else.
 * @param createSchema Creates the schema that consists of the given types or values.
 */
function mergeSchemas(
  schemas: readonly JSONSchema[],
  getItems: (schema: JSONSchema) => readonly any[] | null,
  createSchema: (items: readonly any[]) => JSONSchema
): readonly JSONSchema[] {
  const otherSchemas: JSONSchema[] = [];
  const itemGroups: Array<readonly any[]> = [];

  let index = 0;

  for (let i = 0; i < schemas.length; ++i) {
    const items = getItems(schemas[i]);

    if (items === null) {
      otherSchemas.push(schemas[i]);
      continue;
    }

    if (itemGroups.length === 0) {
      index = i;
    }

    itemGroups.push(items);
  }

  if (itemGroups.length < 2) {
    return schemas;
  }

  otherSchemas.splice(index, 0, createSchema(itemGroups.flat()));

  return otherSchemas;
}

/**
 * Returns the schema that also allows `null`, or `null` if a union is required.
 */
function allowNull(schema: JSONSchema): JSONSchema | null {
  const { type, enum: values, const: value } = schema;

  if (
    type === undefined ||
    // Unlike keywords that describe a specific type, these ones are applied to null
    schema.$ref !== undefined ||
    schema.allOf !== undefined ||
    schema.anyOf !== undefined ||
    schema.oneOf !== undefined ||
    schema.not !== undefined
  ) {
    return null;
  }

  const nullableSchema = { ...schema, ...createTypesSchema([...toArray(type), 'null']) };

  if (values !== undefined || value !== undefined) {
    delete nullableSchema.const;
    nullableSchema.enum = unique([...(values || [value]), null]);
  }

  return nullableSchema;
}

function createTypesSchema(types: readonly string[]): JSONSchema {
  types = unique(types);

  if (types.includes('number')) {
    // Integers are numbers
    types = types.filter(type => type !== 'integer');
  }

  return { type: types.length === 1 ? types[0] : types };
}

/**
 * Returns types that conform the schema, or `null` if there's something except types.
 */
function getOnlyTypes(schema: JSONSchema): readonly string[] | null {
  return hasOnly(schema, 'type') ? toArray(schema.type!) : null;
}

function createValuesSchema(values: readonly unknown[]): JSONSchema {
  values = unique(values);

  if (values.length === 0) {
    return { not: {} };
  }

  const types = unique(values.map(value => Type.of(value).name));

  if (values.length === 1) {
    return values[0] === null ? { type: 'null' } : { type: types[0], const: values[0] };
  }

  if (types.length > 2 || (types.length === 2 && !types.includes('null'))) {
    return { enum: values };
  }

  return { ...createTypesSchema(types), enum: values };
}

/**
 * Returns values that conform the schema, or `null` if there's something except values.
 */
function getOnlyValues(schema: JSONSchema): readonly unknown[] | null {
  const { type, enum: values, const: value, ...rest } = schema;

  if (!isAny(rest) || (values === undefined && value === undefined)) {
    return null;
  }

  return values || [value];
}

function hasOnly(schema: JSONSchema, keyword: string): boolean {
  return schema[keyword] !== undefined && Object.keys(schema).length === 1;
}

function isAny(schema: JSONSchema): boolean {
  return Object.keys(schema).length === 0;
}

function isNever(schema: JSONSchema): boolean {
  return hasOnly(schema, 'not') && isAny(schema.not as JSONSchema);
}

/**
 * Returns `true` if there's a JSON value that is equal to the given value.
 */
function isJSONPrimitive(value: unknown): boolean {
  return value === null || typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value);
}

function isJSONValue(value: unknown): boolean {
  if (isArray(value)) {
    return value.every(isJSONValue);
  }

  return isJSONPrimitive(value) || (isPlainObject(value) && Object.values(value).every(isJSONValue));
}

function mapValues<T, U>(obj: Record<string, T>, cb: (value: T) => U): Record<string, U> {
  const output = {};
  const keys = Object.keys(obj);

  for (let i = 0; i < keys.length; ++i) {
    setProperty(output, keys[i], cb(obj[keys[i]]));
  }

  return output;
}

/**
 * Converts the schema from draft 2020-12 to the given dialect.
 */
function adaptSchema(schema: any, dialect: JSONSchemaDialect): any {
  if (dialect === 'draft-2020-12' || typeof schema === 'boolean') {
    return schema;
  }

  if (isArray(schema)) {
    return schema.map(schema => adaptSchema(schema, dialect));
  }

  let output: JSONSchema = {};

  const keywords = Object.keys(schema);

  for (let i = 0; i < keywords.length; ++i) {
    const keyword = keywords[i];

    if (keyword === 'properties') {
      output.properties = mapValues(schema.properties, schema => adaptSchema(schema, dialect));
      continue;
    }

    output[keyword] = schemaKeywords.includes(keyword) ? adaptSchema(schema[keyword], dialect) : schema[keyword];
  }

  if (output.$ref !== undefined && keywords.length !== 1) {
    // Keywords next to a reference are ignored
    const { $ref, allOf = [], ...rest } = output;

    output = { ...rest, allOf: [{ $ref }, ...allOf] };
  }

  if (dialect !== 'draft-07') {
    adaptDraft06Keywords(output);
  }

  if (dialect === 'openapi-3.0') {
    adaptOpenAPI(output);
  } else {
    adaptTuple(output);
  }

  return output;
}

/**
 * Replaces the tuple syntax that was introduced in draft 2020-12.
 */
function adaptTuple(schema: JSONSchema): void {
  const { prefixItems, items } = schema;

  if (prefixItems === undefined) {
    return;
  }

  delete schema.prefixItems;

  schema.items = prefixItems;

  if (items !== undefined) {
    schema.additionalItems = items as JSONSchema;
  }
}

/**
 * Replaces keywords that were introduced in draft 06.
 */
function adaptDraft06Keywords(schema: JSONSchema): void {
  const { const: value, contains, minimum, maximum, exclusiveMinimum, exclusiveMaximum } = schema;

  delete schema.propertyNames;

  if (value !== undefined) {
    delete schema.const;
    schema.enum = [value];
  }

  if (contains !== undefined) {
    delete schema.contains;
    addKeyword(schema, 'not', { type: 'array', items: { not: contains } });
  }

  if (typeof exclusiveMinimum === 'number') {
    delete schema.exclusiveMinimum;

    if (minimum === undefined || minimum <= exclusiveMinimum) {
      schema.minimum = exclusiveMinimum;
      schema.exclusiveMinimum = true;
    }
  }

  if (typeof exclusiveMaximum === 'number') {
    delete schema.exclusiveMaximum;

    if (maximum === undefined || maximum >= exclusiveMaximum) {
      schema.maximum = exclusiveMaximum;
      schema.exclusiveMaximum = true;
    }
  }
}

/**
 * Replaces what isn't supported by OpenAPI 3.0: `null` isn't a type, there can be only one type, and items of a tuple
 * cannot be described separately.
 */
function adaptOpenAPI(schema: JSONSchema): void {
  const { type, prefixItems, items, examples } = schema;

  if (examples !== undefined) {
    delete schema.examples;
    schema.example = examples[0];
  }

  if (prefixItems !== undefined) {
    delete schema.prefixItems;

    if (items === false) {
      schema.items = { anyOf: prefixItems };
      schema.maxItems = Math.min(schema.maxItems ?? prefixItems.length, prefixItems.length);
    } else {
      schema.items = items === undefined ? {} : { anyOf: [...prefixItems, items] };
    }
  }

  if (type === undefined) {
    return;
  }

  const types = toArray(type);
  const typeSchemas: JSONSchema[] = [];

  for (let i = 0; i < types.length; ++i) {
    if (types[i] === 'array') {
      // Items are required
      typeSchemas.push({ type: 'array', items: schema.items || {} });
      continue;
    }

    if (types[i] !== 'null') {
      typeSchemas.push({ type: types[i] });
    }
  }

  if (typeSchemas.length === 0) {
    typeSchemas.push({ type: 'string', enum: [null] });
  }

  if (types.includes('null')) {
    typeSchemas[0].nullable = true;
  }

  if (typeSchemas.length === 1) {
    Object.assign(schema, typeSchemas[0]);
    return;
  }

  delete schema.type;

  addKeyword(schema, 'anyOf', typeSchemas);
}
