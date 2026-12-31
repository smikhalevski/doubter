import '../plugin/array-essentials.ts';
import '../plugin/number-essentials.ts';
import '../plugin/object-essentials.ts';
import '../plugin/string-essentials.ts';
import {
  CODE_ANY_REFINE,
  CODE_ARRAY_INCLUDES,
  CODE_NUMBER_MULTIPLE_OF,
  CODE_STRING_MAX,
  CODE_STRING_MIN,
  CODE_TYPE_CONST,
  CODE_TYPE_ENUM,
  MESSAGE_ARRAY_INCLUDES,
  MESSAGE_NUMBER_MULTIPLE_OF,
  MESSAGE_STRING_MAX,
  MESSAGE_STRING_MIN,
  MESSAGE_TYPE_CONST,
  MESSAGE_TYPE_ENUM,
} from '../constants.ts';
import { toArray } from '../internal/arrays.ts';
import { identity, isArray, isEqual, isObjectLike } from '../internal/lang.ts';
import { hasOwn, setProperty } from '../internal/objects.ts';
import {
  addCheckOperation,
  concatIssues,
  reduceMaxIssues,
  singleIssueParseOptions,
  unshiftIssuesPath,
} from '../internal/shapes.ts';
import { ArrayShape } from '../shape/ArrayShape.ts';
import { BooleanShape } from '../shape/BooleanShape.ts';
import { ConstShape } from '../shape/ConstShape.ts';
import { EnumShape } from '../shape/EnumShape.ts';
import { IntersectionShape } from '../shape/IntersectionShape.ts';
import { LazyShape } from '../shape/LazyShape.ts';
import { NeverShape } from '../shape/NeverShape.ts';
import { NumberShape } from '../shape/NumberShape.ts';
import { ObjectShape } from '../shape/ObjectShape.ts';
import { RecordShape } from '../shape/RecordShape.ts';
import type { AnyShape } from '../shape/Shape.ts';
import { DenyShape, ExcludeShape, ReplaceShape, Shape } from '../shape/Shape.ts';
import { StringShape } from '../shape/StringShape.ts';
import type { LookupCallback } from '../shape/UnionShape.ts';
import { createLookup, UnionShape } from '../shape/UnionShape.ts';
import { Type } from '../Type.ts';
import type { OperationCallback, ParseOptions, Result } from '../types.ts';
import type { JSONSchema } from './types.ts';
import { pickAnnotations } from './utils.ts';

interface Context {
  readonly rootSchema: JSONSchema | boolean;

  /**
   * Shapes of schemas by their references, or `null` if a schema is being converted.
   */
  readonly refShapes: Map<string, AnyShape | null>;

  /**
   * `true` if keywords next to a reference must be ignored.
   */
  readonly areRefSiblingsIgnored: boolean;
}

/**
 * Keywords that are applied only to values of a specific type.
 */
const keywordsByType: Record<string, readonly string[]> = {
  array: ['prefixItems', 'items', 'minItems', 'maxItems', 'uniqueItems', 'contains'],
  boolean: [],
  null: [],
  number: ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf'],
  object: [
    'properties',
    'required',
    'additionalProperties',
    'patternProperties',
    'propertyNames',
    'minProperties',
    'maxProperties',
  ],
  string: ['minLength', 'maxLength', 'pattern'],
};

/**
 * Keywords that list allowed types or values.
 */
const typingKeywords: readonly string[] = ['type', 'enum', 'const'];

/**
 * Keywords that are applied depending on whether a value conforms the `if` schema.
 */
const conditionalKeywords: readonly string[] = ['then', 'else'];

/**
 * Keywords that constrain an object if it has a specific key.
 */
const dependencyKeywords: readonly string[] = ['dependencies', 'dependentRequired', 'dependentSchemas'];

/**
 * Keywords that cannot be ignored, since they constrain values.
 */
const unsupportedKeywords: readonly string[] = [
  '$dynamicRef',
  '$recursiveRef',
  'unevaluatedItems',
  'unevaluatedProperties',
];

/**
 * Creates the shape that accepts values that conform the JSON Schema.
 *
 * Default values are applied, the `uri` format is checked, and other formats are {@link Shape.annotations annotations}.
 *
 * @param schema The schema to convert.
 * @returns The shape that validates values the same way the schema does.
 * @template TInputValue The type of values that conform the schema.
 * @template TOutputValue The type of values with applied defaults.
 * @throws {@link !Error} if the schema has an unsupported keyword, or refers to another document.
 */
export function fromJSONSchema<TInputValue = any, TOutputValue = TInputValue>(
  schema: JSONSchema | boolean
): Shape<TInputValue, TOutputValue> {
  return createRefShape('#', {
    rootSchema: schema,
    refShapes: new Map(),
    // Keywords next to a reference are supported since draft 2019-09
    areRefSiblingsIgnored:
      typeof schema === 'object' && schema.$schema !== undefined && schema.$schema.includes('/draft-0'),
  });
}

function createRefShape(ref: string, context: Context): AnyShape {
  const { refShapes } = context;

  let shape = refShapes.get(ref);

  if (shape === null) {
    // The schema refers to itself
    return new LazyShape(() => refShapes.get(ref)!, identity);
  }

  if (shape === undefined) {
    refShapes.set(ref, null);

    shape = createShape(resolveRef(ref, context), context);

    refShapes.set(ref, shape);
  }

  return shape;
}

function resolveRef(ref: string, context: Context): JSONSchema | boolean {
  const keys = ref.split('/');

  let schema: any = context.rootSchema;

  for (let i = 1; i < keys.length; ++i) {
    // Reserved characters of a JSON pointer are escaped, and the pointer is a URI fragment
    const key = decodeURIComponent(keys[i]).replace(/~1/g, '/').replace(/~0/g, '~');

    schema = isObjectLike(schema) && hasOwn(schema, key) ? schema[key] : undefined;
  }

  if (keys[0] !== '#' || schema === undefined) {
    throw new Error('Cannot resolve JSON Schema reference: ' + ref);
  }

  return schema;
}

function hasKeyword(schema: JSONSchema, keywords: readonly string[]): boolean {
  return keywords.some(keyword => schema[keyword] !== undefined);
}

/**
 * Returns `true` if the schema has a keyword that is applied only to values of a specific type.
 */
function hasTypeKeyword(schema: JSONSchema): boolean {
  // Other formats aren't checked
  return schema.format === 'uri' || Object.values(keywordsByType).some(keywords => hasKeyword(schema, keywords));
}

/**
 * Creates the shape of a schema.
 *
 * Keywords of a schema don't depend on each other, so shapes are created for groups of keywords, and a value must
 * conform all of them.
 */
function createShape(schema: JSONSchema | boolean, context: Context): AnyShape {
  if (typeof schema === 'boolean') {
    return schema ? new Shape() : new NeverShape();
  }

  const {
    $ref,
    allOf,
    anyOf,
    oneOf,
    not,
    nullable,
    default: defaultValue,
    if: ifSchema,
    then: thenSchema = true,
    else: elseSchema = true,
  } = schema;

  if ($ref !== undefined && context.areRefSiblingsIgnored) {
    return createRefShape($ref, context);
  }

  for (let i = 0; i < unsupportedKeywords.length; ++i) {
    const keyword = unsupportedKeywords[i];

    if (schema[keyword] !== undefined && schema[keyword] !== true) {
      throw new Error('Unsupported JSON Schema keyword: ' + keyword);
    }
  }

  const types = getTypes(schema);
  const typeShapes = types.map(type => createTypeShape(type, schema, context));
  const values = getValues(schema, types);
  const shapes: AnyShape[] = [];

  if (types.length !== 0 && (values === null || hasTypeKeyword(schema))) {
    // The type of listed values is known, so it's checked only along with its keywords
    shapes.push(uniteShapes(typeShapes));
  }

  if (values !== null) {
    shapes.push(createValuesShape(values));
  }

  if ($ref !== undefined) {
    shapes.push(createRefShape($ref, context));
  }

  if (allOf !== undefined) {
    shapes.push(...createShapes(allOf, context));
  }

  if (anyOf !== undefined) {
    shapes.push(uniteShapes(createShapes(anyOf, context)));
  }

  if (oneOf !== undefined) {
    shapes.push(...createOneOfShapes(createShapes(oneOf, context)));
  }

  if (not !== undefined) {
    shapes.push(new ExcludeShape(new Shape(), createShape(not, context)));
  }

  if (ifSchema !== undefined && hasKeyword(schema, conditionalKeywords)) {
    shapes.push(createConditionalShape(ifSchema, thenSchema, elseSchema, context));
  }

  if (hasKeyword(schema, dependencyKeywords)) {
    shapes.push(...createDependencyShapes(schema, context));
  }

  let shape = intersectShapes(shapes);

  if (nullable === true && types.length === 0) {
    shape = new ReplaceShape(shape, null, null);
  }

  if (defaultValue !== undefined) {
    shape = addDefault(shape, defaultValue);
  }

  const annotations = pickAnnotations(schema);

  return Object.keys(annotations).length === 0 ? shape : shape.annotate(annotations);
}

/**
 * Replaces `undefined` with the default value, to which default values of its properties are applied.
 */
function addDefault(shape: AnyShape, defaultValue: unknown): AnyShape {
  const defaultShape = new ReplaceShape(shape, undefined, defaultValue);

  if (!isObjectLike(defaultValue)) {
    return defaultShape;
  }

  let isApplied = false;

  return addInternalOperation(defaultShape, (value, _param, options) => {
    if (value !== defaultValue || isApplied) {
      // The default value of a recursive schema can contain itself
      return null;
    }

    isApplied = true;

    try {
      const result = shape.try(value, options);

      // An invalid default value is used as is
      return result.ok ? result : null;
    } finally {
      isApplied = false;
    }
  });
}

function createShapes(schemas: ReadonlyArray<JSONSchema | boolean>, context: Context): AnyShape[] {
  return schemas.map(schema => createShape(schema, context));
}

function uniteShapes(shapes: readonly AnyShape[]): AnyShape {
  return shapes.length === 1 ? shapes[0] : new UnionShape(shapes);
}

function intersectShapes(shapes: readonly AnyShape[]): AnyShape {
  if (shapes.length === 0) {
    return new Shape();
  }

  return shapes.length === 1 ? shapes[0] : new IntersectionShape(shapes);
}

/**
 * Returns types that are allowed by the schema, or an empty array if any type is allowed.
 */
function getTypes(schema: JSONSchema): readonly string[] {
  const { type, nullable } = schema;

  if (type !== undefined) {
    return nullable === true ? toArray(type).concat('null') : toArray(type);
  }

  // Keywords of a type are ignored if a value has another type
  return hasTypeKeyword(schema) ? Object.keys(keywordsByType) : [];
}

/**
 * Returns values that are listed in the schema and have one of the given types, or `null` if any value is allowed.
 */
function getValues(schema: JSONSchema, types: readonly string[]): readonly unknown[] | null {
  let { enum: values } = schema;

  if (schema.const !== undefined) {
    values = values === undefined || values.some(value => isDeepEqual(value, schema.const)) ? [schema.const] : [];
  }

  if (values === undefined) {
    return null;
  }

  return types.length === 0 ? values : values.filter(value => hasType(value, types));
}

function hasType(value: unknown, types: readonly string[]): boolean {
  return types.includes(Type.of(value).name) || (types.includes('integer') && Number.isInteger(value));
}

/**
 * Creates the shape that accepts only the given values.
 */
function createValuesShape(values: readonly unknown[]): AnyShape {
  if (values.some(isObjectLike)) {
    return createDeepEqualShape(values);
  }

  if (values.length === 0) {
    return new NeverShape();
  }

  return values.length === 1 ? new ConstShape(values[0]) : new EnumShape(values);
}

function createTypeShape(type: string, schema: JSONSchema, context: Context): AnyShape {
  switch (type) {
    case 'array':
      return createArrayShape(schema, context);

    case 'boolean':
      return new BooleanShape();

    case 'integer':
      return addNumberChecks(new NumberShape().int(), schema);

    case 'null':
      return new ConstShape(null);

    case 'number':
      return addNumberChecks(new NumberShape(), schema);

    case 'object':
      return createObjectShape(schema, context);

    case 'string':
      return createStringShape(schema);
  }

  throw new Error('Unknown JSON Schema type: ' + type);
}

function createStringShape(schema: JSONSchema): AnyShape {
  const { minLength, maxLength, pattern, format } = schema;

  let shape = new StringShape();

  if (minLength !== undefined) {
    shape = addCheckOperation(shape, CODE_STRING_MIN, MESSAGE_STRING_MIN, minLength, undefined, value =>
      hasMinLength(value, minLength)
    );
  }

  if (maxLength !== undefined) {
    shape = addCheckOperation(
      shape,
      CODE_STRING_MAX,
      MESSAGE_STRING_MAX,
      maxLength,
      undefined,
      value => !hasMinLength(value, maxLength + 1)
    );
  }

  if (pattern !== undefined) {
    shape = shape.regex(createRegExp(pattern));
  }

  return format === 'uri' ? shape.url() : shape;
}

/**
 * Returns `true` if the string has at least the given number of characters, a surrogate pair is a single character.
 */
function hasMinLength(str: string, minLength: number): boolean {
  let { length } = str;

  if (length < minLength || length >= minLength * 2) {
    // A character takes one or two code units, so there's no need to count characters
    return length >= minLength;
  }

  for (let i = 1; i < str.length; ++i) {
    // The high surrogate is followed by the low surrogate
    if ((str.charCodeAt(i) & 0xfc00) === 0xdc00 && (str.charCodeAt(i - 1) & 0xfc00) === 0xd800) {
      --length;
    }
  }

  return length >= minLength;
}

function createRegExp(pattern: string): RegExp {
  try {
    return new RegExp(pattern, 'u');
  } catch {
    // The pattern has escape sequences that aren't allowed in the unicode mode
    return new RegExp(pattern);
  }
}

function addNumberChecks(shape: NumberShape, schema: JSONSchema): AnyShape {
  const { minimum, maximum, exclusiveMinimum, exclusiveMaximum, multipleOf } = schema;

  if (minimum !== undefined) {
    // Exclusive limits are flags in draft 04
    shape = exclusiveMinimum === true ? shape.gt(minimum) : shape.gte(minimum);
  }

  if (maximum !== undefined) {
    shape = exclusiveMaximum === true ? shape.lt(maximum) : shape.lte(maximum);
  }

  if (typeof exclusiveMinimum === 'number') {
    shape = shape.gt(exclusiveMinimum);
  }

  if (typeof exclusiveMaximum === 'number') {
    shape = shape.lt(exclusiveMaximum);
  }

  if (multipleOf !== undefined) {
    shape = addCheckOperation(
      shape,
      CODE_NUMBER_MULTIPLE_OF,
      MESSAGE_NUMBER_MULTIPLE_OF,
      multipleOf,
      undefined,
      value => isMultipleOf(value, multipleOf)
    );
  }

  return shape;
}

function isMultipleOf(value: number, divisor: number): boolean {
  const remainder = value % divisor;

  if (remainder === 0 || Number.isInteger(divisor)) {
    return remainder === 0;
  }

  // Decimal fractions don't have an exact binary representation
  const quotient = value / divisor;

  return Math.abs(Math.round(quotient) - quotient) <= Math.abs(quotient) * Number.EPSILON * 2;
}

function createArrayShape(schema: JSONSchema, context: Context): AnyShape {
  const { prefixItems, items, additionalItems, minItems = 0, maxItems, uniqueItems, contains } = schema;

  // Before draft 2020-12 a tuple was described with an array of items
  const headShapes = createShapes(prefixItems || (isArray(items) ? items : []), context);
  const restSchema = isArray(items) ? additionalItems : items;
  const restShape = restSchema === false ? null : createShape(restSchema ?? true, context);

  let shape = createTupleShape(headShapes, restShape, minItems);

  if (minItems !== 0 && minItems !== headShapes.length) {
    // The tuple shape requires all its items
    shape = shape.min(minItems);
  }

  if (maxItems !== undefined) {
    shape = shape.max(maxItems);
  }

  if (uniqueItems === true) {
    shape = addCheckOperation(shape, CODE_ANY_REFINE, 'Must have unique items', undefined, undefined, isUnique);
  }

  return contains === undefined ? shape : addContainsChecks(shape, createShape(contains, context), schema);
}

function addContainsChecks(shape: AnyShape, itemShape: AnyShape, schema: JSONSchema): AnyShape {
  const { minContains = 1, maxContains } = schema;

  if (minContains > 0) {
    shape = addCheckOperation(
      shape,
      CODE_ARRAY_INCLUDES,
      minContains === 1 ? MESSAGE_ARRAY_INCLUDES : 'Must include at least ' + minContains + ' matching values',
      itemShape,
      undefined,
      value => getMatchCount(value, itemShape, minContains) === minContains
    );
  }

  if (maxContains !== undefined) {
    shape = addCheckOperation(
      shape,
      CODE_ANY_REFINE,
      'Must include at most ' + maxContains + ' matching values',
      itemShape,
      undefined,
      value => getMatchCount(value, itemShape, maxContains + 1) <= maxContains
    );
  }

  return shape;
}

/**
 * Returns the number of values that conform the shape, but no more than the maximum count.
 */
function getMatchCount(values: readonly unknown[], shape: AnyShape, maxCount: number): number {
  let count = 0;

  for (let i = 0; i < values.length && count < maxCount; ++i) {
    if (shape.try(values[i], singleIssueParseOptions).ok) {
      ++count;
    }
  }

  return count;
}

function createTupleShape(
  headShapes: readonly AnyShape[],
  restShape: AnyShape | null,
  minLength: number
): ArrayShape<any, any> {
  const tupleShape = new ArrayShape(headShapes as [], restShape);

  if (minLength >= headShapes.length) {
    return tupleShape;
  }

  // An array can be shorter than the tuple, so there's a shape for each length
  const shapes = headShapes.map((_shape, index) => new ArrayShape(headShapes.slice(0, index) as [], null));

  return addInternalOperation(new ArrayShape([], new Shape()), (value, _param, options) =>
    toResult((value.length < shapes.length ? shapes[value.length] : tupleShape).try(value, options))
  );
}

function createObjectShape(schema: JSONSchema, context: Context): AnyShape {
  const { properties = {}, required = [], patternProperties, propertyNames, minProperties, maxProperties } = schema;

  const keys = Object.keys(properties);
  const requiredKeys = new Set(required);
  const propShapes: Record<string, AnyShape> = {};

  // Properties that match a pattern aren't additional, so they are checked along with patterns
  const additionalProperties = patternProperties === undefined ? (schema.additionalProperties ?? true) : true;

  for (let i = 0; i < keys.length; ++i) {
    const key = keys[i];

    setProperty(propShapes, key, createPropertyShape(properties[key], requiredKeys.has(key), context));
  }

  for (let i = 0; i < required.length; ++i) {
    if (!hasOwn(propShapes, required[i])) {
      setProperty(propShapes, required[i], createPropertyShape(additionalProperties, true, context));
    }
  }

  let shape = new ObjectShape(
    propShapes,
    typeof additionalProperties === 'boolean' ? null : createShape(additionalProperties, context),
    undefined,
    additionalProperties === false ? 'exact' : 'preserved'
  );

  if (patternProperties !== undefined) {
    shape = addPatternProperties(shape, schema, context);
  }

  if (minProperties !== undefined) {
    shape = shape.minKeyCount(minProperties);
  }

  if (maxProperties !== undefined) {
    shape = shape.maxKeyCount(maxProperties);
  }

  if (propertyNames === undefined) {
    return shape;
  }

  return new IntersectionShape([shape, new RecordShape(createShape(propertyNames, context), new Shape())]);
}

function createPropertyShape(schema: JSONSchema | boolean, isRequired: boolean, context: Context): AnyShape {
  const shape = createShape(schema, context);

  if (hasDefault(shape)) {
    // The default value is used if there's no property
    return shape;
  }

  if (isRequired) {
    return isTyped(schema, context) ? shape : new DenyShape(shape, undefined);
  }

  if (shape.constructor === Shape && shape.operations.length === 0) {
    return shape;
  }

  return new ReplaceShape(shape, undefined, undefined);
}

/**
 * Returns `true` if the shape replaces `undefined` with the default value.
 *
 * A property that refers back to a recursive schema doesn't use the default value of that schema, since it would be
 * added at every level.
 */
function hasDefault(shape: AnyShape): boolean {
  return shape instanceof ReplaceShape && (shape.inputValue === undefined || hasDefault(shape.baseShape));
}

/**
 * Returns `true` if the schema lists types or values and has no default value, so its shape doesn't accept `undefined`.
 */
function isTyped(schema: JSONSchema | boolean, context: Context): boolean {
  if (typeof schema === 'boolean') {
    return false;
  }

  const { $ref, default: defaultValue } = schema;

  if ($ref !== undefined && context.areRefSiblingsIgnored) {
    return isTyped(resolveRef($ref, context), context);
  }

  if (defaultValue !== undefined) {
    return false;
  }

  return hasKeyword(schema, typingKeywords) || ($ref !== undefined && isTyped(resolveRef($ref, context), context));
}

/**
 * Adds an operation that checks properties that match patterns.
 */
function addPatternProperties(
  shape: ObjectShape<any, any>,
  schema: JSONSchema,
  context: Context
): ObjectShape<any, any> {
  const { properties = {}, patternProperties = {}, additionalProperties = true } = schema;

  const patterns = Object.keys(patternProperties);
  const regexps = patterns.map(createRegExp);
  const patternShapes = patterns.map(pattern => createShape(patternProperties[pattern], context));
  const additionalShape = createShape(additionalProperties, context);

  const getShapes = (key: string): readonly AnyShape[] => {
    const shapes = patternShapes.filter((_shape, index) => regexps[index].test(key));

    return shapes.length === 0 && !hasOwn(properties, key) ? [additionalShape] : shapes;
  };

  return addInternalOperation(shape, (value, _param, options) => applyKeyShapes(value, options, getShapes));
}

/**
 * Applies shapes returned from the callback to values of an object.
 */
function applyKeyShapes(
  input: Record<string, any>,
  options: ParseOptions,
  getShapes: (key: string) => readonly AnyShape[]
): Result {
  const keys = Object.keys(input);

  let output = input;
  let issues = null;
  let childOptions = options;

  for (let i = 0; i < keys.length; ++i) {
    const key = keys[i];
    const shapes = getShapes(key);

    for (let j = 0; j < shapes.length; ++j) {
      const result = shapes[j].try(output[key], childOptions);

      if (!result.ok) {
        unshiftIssuesPath(result.issues, key);
        issues = concatIssues(issues, result.issues);

        if (options.maxIssues !== undefined) {
          if (issues.length >= options.maxIssues) {
            return issues;
          }

          childOptions = reduceMaxIssues(options, childOptions, issues.length);
        }

        continue;
      }

      if (isEqual(result.value, output[key])) {
        continue;
      }

      if (input === output) {
        output = { ...input };
      }

      setProperty(output, key, result.value);
    }
  }

  return issues || { ok: true, value: output };
}

/**
 * Creates shapes that a value conforms only if it conforms exactly one of the given shapes.
 */
function createOneOfShapes(shapes: readonly AnyShape[]): readonly AnyShape[] {
  if (shapes.length === 1) {
    return shapes;
  }

  let lookup: LookupCallback | undefined;

  const singleMatchShape = addCheckOperation(
    new Shape(),
    CODE_ANY_REFINE,
    'Must conform exactly one shape',
    shapes,
    undefined,
    value => {
      // Shapes can refer to a schema that is being converted, so they are examined during parsing
      lookup ||= createLookup(shapes);

      return lookup(value).filter(shape => shape.try(value, singleIssueParseOptions).ok).length <= 1;
    }
  );

  return [new UnionShape(shapes), singleMatchShape];
}

/**
 * Creates shapes that are applied only if an object has a specific key.
 */
function createDependencyShapes(schema: JSONSchema, context: Context): AnyShape[] {
  const entries = dependencyKeywords.flatMap(keyword => Object.entries<any>(schema[keyword] || {}));

  return entries.map(([key, dependency]) =>
    createConditionalShape(
      { type: 'object', required: [key] },
      isArray(dependency) ? { type: 'object', required: dependency } : dependency,
      true,
      context
    )
  );
}

function createConditionalShape(
  ifSchema: JSONSchema | boolean,
  thenSchema: JSONSchema | boolean,
  elseSchema: JSONSchema | boolean,
  context: Context
): AnyShape {
  const ifShape = createShape(ifSchema, context);
  const thenShape = createShape(thenSchema, context);
  const elseShape = createShape(elseSchema, context);

  return addInternalOperation(new Shape(), (value, _param, options) =>
    toResult((ifShape.try(value, singleIssueParseOptions).ok ? thenShape : elseShape).try(value, options))
  );
}

/**
 * Adds an operation to the shape. In contrast to {@link Shape.addOperation}, issues aren't cloned, so the callback must
 * return new issues each time.
 */
function addInternalOperation<TShape extends Shape>(shape: TShape, callback: OperationCallback<Result>): TShape {
  return shape['_addOperation']({
    type: callback,
    param: undefined,
    isAsync: false,
    tolerance: 'auto',
    callback,
  });
}

/**
 * Creates the shape that compares objects and arrays by their contents.
 */
function createDeepEqualShape(values: readonly unknown[]): AnyShape {
  const predicate = (value: unknown) => values.some(otherValue => isDeepEqual(otherValue, value));

  if (values.length === 1) {
    return addCheckOperation(new Shape(), CODE_TYPE_CONST, MESSAGE_TYPE_CONST, values[0], undefined, predicate);
  }

  return addCheckOperation(new Shape(), CODE_TYPE_ENUM, MESSAGE_TYPE_ENUM, values, undefined, predicate);
}

function isDeepEqual(a: unknown, b: unknown): boolean {
  if (!isObjectLike(a) || !isObjectLike(b) || isArray(a) !== isArray(b)) {
    return isEqual(a, b);
  }

  const keys = Object.keys(a);

  if (keys.length !== Object.keys(b).length) {
    return false;
  }

  for (let i = 0; i < keys.length; ++i) {
    if (!hasOwn(b, keys[i]) || !isDeepEqual(a[keys[i]], b[keys[i]])) {
      return false;
    }
  }

  return true;
}

/**
 * Returns `true` if there are no values that are deeply equal.
 */
function isUnique(values: readonly unknown[]): boolean {
  if (new Set(values).size !== values.length) {
    return false;
  }

  const objects = values.filter(isObjectLike);

  if (objects.length > 50) {
    // There are too many pairs to compare
    return new Set(objects.map(serialize)).size === objects.length;
  }

  for (let i = 0; i < objects.length; ++i) {
    for (let j = 0; j < i; ++j) {
      if (isDeepEqual(objects[i], objects[j])) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Returns the string that is the same for values that are deeply equal.
 */
function serialize(value: unknown): string {
  if (isArray(value)) {
    return '[' + value.map(serialize).join() + ']';
  }

  if (isObjectLike(value)) {
    const keys = Object.keys(value).sort();

    return '{' + keys.map(key => JSON.stringify(key) + ':' + serialize(value[key])).join() + '}';
  }

  return typeof value === 'string' ? JSON.stringify(value) : String(value);
}

function toResult(result: ReturnType<AnyShape['try']>): Result {
  return result.ok ? result : result.issues;
}
