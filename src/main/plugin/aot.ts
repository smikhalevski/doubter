/**
 * The plugin that compiles shapes to increase runtime performance.
 *
 * ```ts
 * import * as d from 'doubter/core';
 * import 'doubter/plugin/aot';
 *
 * d.object({ foo: d.string() }).parse({ foo: 'Mars' });
 * ```
 *
 * @module plugin/aot
 */

import { coerceToBigInt } from '../coerce/bigint.js';
import { coerceToBoolean } from '../coerce/boolean.js';
import { coerceToDate } from '../coerce/date.js';
import { NEVER } from '../coerce/never.js';
import { coerceToNumber } from '../coerce/number.js';
import { coerceToString } from '../coerce/string.js';
import { isArray, isEqual, isObject, isPlainObject, isValidDate } from '../internal/lang.js';
import {
  cloneRecord,
  defineReadonlyProperty,
  restoreClone,
  restorePrototype,
  setProperty,
} from '../internal/objects.js';
import {
  AlterOperation,
  captureIssues,
  CheckOperation,
  composeOperations,
  concatIssues,
  defaultParseOptions,
  nextNonce,
  unshiftIssuesPath,
} from '../internal/shapes.js';
import { ArrayShape } from '../shape/ArrayShape.js';
import { BigIntShape } from '../shape/BigIntShape.js';
import { BooleanShape } from '../shape/BooleanShape.js';
import { ConstShape } from '../shape/ConstShape.js';
import { DateShape } from '../shape/DateShape.js';
import { EnumShape } from '../shape/EnumShape.js';
import { FunctionShape, KEY_RETURN, parseValue } from '../shape/FunctionShape.js';
import { InstanceShape } from '../shape/InstanceShape.js';
import { IntersectionShape } from '../shape/IntersectionShape.js';
import { MapShape } from '../shape/MapShape.js';
import { NumberShape } from '../shape/NumberShape.js';
import { ObjectShape } from '../shape/ObjectShape.js';
import { freezeOutput, ReadonlyShape } from '../shape/ReadonlyShape.js';
import { anyKeyShape, RecordShape } from '../shape/RecordShape.js';
import { SetShape } from '../shape/SetShape.js';
import { CatchShape, ConvertShape, DenyShape, PipeShape, ReplaceShape, Shape } from '../shape/Shape.js';
import { StringShape } from '../shape/StringShape.js';
import { SymbolShape } from '../shape/SymbolShape.js';
import { UnionShape } from '../shape/UnionShape.js';
import { Issue, Operation, ParseOptions, Result } from '../types.js';
import { ValidationError } from '../ValidationError.js';

/**
 * Returns the output of the shape type without side effects, or {@link INVALID} if the input is invalid.
 */
type Convert = (input: any) => unknown;

/**
 * Does the same as {@link Shape._apply}.
 */
type Apply = (input: any, options: ParseOptions, nonce: number) => Result;

/**
 * Returns the function that calls `fn` if its arguments are valid, or calls `ensuredFn` otherwise.
 */
type Ensure = (fn: Function, ensuredFn: Function, options: ParseOptions) => Function;

/**
 * The maximum number of values that are compared one by one. If there are more values, a lookup is faster.
 */
const MAX_COMPARISON_COUNT = 12;

/**
 * The marker that is returned if the input is invalid.
 */
const INVALID = Symbol('invalid');

/**
 * The marker in the source of a conversion that is impossible, since user callbacks must be called.
 */
const UNCONVERTIBLE = '/*unconvertible*/';

/**
 * The marker in the source of a conversion that may reject valid input.
 */
const INEXACT = '/*inexact*/';

/**
 * The condition that is `true` if the `input` variable holds a class instance. An engine knows the prototype after a
 * property is read, so its check is almost free then.
 */
const notPlainObjectSource = 'input.constructor !== Object || Object.getPrototypeOf(input) !== Object.prototype';

const earlyReturnParseOptions: ParseOptions = Object.freeze({ isEarlyReturn: true });

/**
 * Values that are available in the generated code.
 */
const helpers = {
  addIssues,
  captureIssues,
  cloneRecord,
  INVALID,
  isArray,
  isEqual,
  isObject,
  isPlainObject,
  isValidDate,
  NEVER,
  nextNonce,
  restoreClone,
  restorePrototype,
  setProperty,
  sortIssues,
  ValidationError,
};

interface ValueType {
  ctor: abstract new (...args: any[]) => Shape;

  /**
   * Coerces the value to the type, or returns {@link NEVER} if coercion isn't possible.
   */
  coerce: ((input: any) => unknown) | null;

  /**
   * Returns the condition that is `true` if the variable holds a value of the type.
   */
  getCondition: (input: string) => string;
}

/**
 * Types of primitive values and dates.
 */
const valueTypes: ValueType[] = [
  { ctor: StringShape, coerce: coerceToString, getCondition: input => `typeof ${input} === "string"` },
  {
    ctor: NumberShape,
    coerce: coerceToNumber,
    getCondition: input => `typeof ${input} === "number" && ${input} === ${input}`,
  },
  { ctor: BooleanShape, coerce: coerceToBoolean, getCondition: input => `typeof ${input} === "boolean"` },
  { ctor: BigIntShape, coerce: coerceToBigInt, getCondition: input => `typeof ${input} === "bigint"` },
  { ctor: DateShape, coerce: coerceToDate, getCondition: input => `isValidDate(${input})` },
  { ctor: SymbolShape, coerce: null, getCondition: input => `typeof ${input} === "symbol"` },
];

const applyRests = {
  _applyRestChecked: ObjectShape.prototype['_applyRestChecked'],
  _applyRestUnchecked: ObjectShape.prototype['_applyRestUnchecked'],
};

const getConvert = memoize(compileConvert);

const getApply = memoize(compileApply);

const getHasUnknownKeys = memoize(compileHasUnknownKeys);

const getEnsure = memoize(compileEnsure);

try {
  // Assert code evaluation support
  new Function('');

  for (const key of ['parse', 'try', 'parseOrDefault'] as const) {
    const getter = Object.getOwnPropertyDescriptor(Shape.prototype, key)!.get!;

    Object.defineProperty(Shape.prototype, key, {
      configurable: true,

      get(this: Shape) {
        return this.isAsync ? getter.call(this) : defineReadonlyProperty(this, key, compileMethod(this, key));
      },
    });
  }

  for (const key of ['_applyRestChecked', '_applyRestUnchecked'] as const) {
    Object.defineProperty(ObjectShape.prototype, key, {
      configurable: true,

      get(this: ObjectShape<any, any>) {
        const applyRest = this.restShape === null ? compileApplyObject(this, false) : applyRests[key];

        return defineReadonlyProperty(this, key, applyRest);
      },
    });
  }

  const { ensure } = FunctionShape.prototype;

  FunctionShape.prototype.ensure = function (this: FunctionShape<any, any, any>, fn: Function, options?: ParseOptions) {
    const ensuredFn = ensure.call(this, fn as any, options);
    const ensureFn = getEnsure(this);

    return ensureFn === null
      ? ensuredFn
      : ensureFn(fn, ensuredFn, options || this['_parseOptions'] || defaultParseOptions);
  } as typeof ensure;
} catch {
  // Code evaluation isn't supported
}

function memoize<S extends Shape, T>(cb: (shape: S) => T): (shape: S) => T {
  const cache = new WeakMap<S, T>();

  return shape => {
    let value = cache.get(shape);

    if (value === undefined) {
      value = cb(shape);
      cache.set(shape, value);
    }
    return value;
  };
}

/**
 * Evaluates the source of a function.
 *
 * @param source The source to evaluate.
 * @param refs Values that are available in the source, see {@link toSource}.
 */
function compile(source: string, refs: unknown[]): any {
  // An engine doesn't check that parameters are initialized each time they are used, but it does so for constants.
  // Parentheses around a function make an engine compile it right away.
  return new Function(
    ...Object.keys(helpers),
    ...refs.map((_ref, index) => 'ref' + index),
    `'use strict'; return (${source});`
  )(...Object.values(helpers), ...refs);
}

/**
 * Returns the source of a literal, or the name of the variable that holds the value.
 */
function toSource(value: unknown, refs: unknown[]): string {
  if (typeof value === 'string') {
    return toStringSource(value);
  }
  if (typeof value === 'number') {
    return Object.is(value, -0) ? '-0' : String(value);
  }
  if (typeof value === 'boolean' || value === null || value === undefined) {
    return String(value);
  }
  const index = refs.indexOf(value);

  return 'ref' + (index === -1 ? refs.push(value) - 1 : index);
}

/**
 * Returns the source of a string literal. It has no "=", so it isn't mistaken for an assignment, see {@link isChanging}.
 */
function toStringSource(value: string): string {
  return JSON.stringify(value).replace(/=/g, '\\x3d');
}

/**
 * Returns `true` if the shape parses the input in the same way as the given class.
 */
function is<T extends Shape>(shape: Shape, ctor: abstract new (...args: any[]) => T): shape is T {
  return shape['_apply'] === ctor.prototype['_apply'];
}

/**
 * Compiles {@link Shape.parse}, {@link Shape.try}, or {@link Shape.parseOrDefault}.
 */
function compileMethod(shape: Shape, key: 'parse' | 'try' | 'parseOrDefault'): any {
  const refs: unknown[] = [];

  let paramsSource = 'value, options';
  let defaultOptions = defaultParseOptions;
  let doneSource = 'return value;';
  let failedSource = 'throw new ValidationError(result);';

  if (key === 'try') {
    doneSource = 'return { ok: true, value };';
    failedSource = 'return { ok: false, issues: result };';
  } else if (key === 'parseOrDefault') {
    paramsSource = 'value, defaultValue, options';
    defaultOptions = earlyReturnParseOptions;
    failedSource = 'return defaultValue;';
  }

  return compile(
    `function (${paramsSource}) {
      options = options || ${toSource(defaultOptions, refs)};
      let nonce;
      let result;

      failed: {
        ${createParseSource(shape, refs)}
        ${doneSource}
      }
      ${failedSource}
    }`,
    refs
  );
}

/**
 * Compiles {@link FunctionShape.ensure} that doesn't create an array of arguments, or returns `null` if arguments or
 * `this` cannot be parsed without side effects.
 */
function compileEnsure({ argsShape, returnShape, thisShape }: FunctionShape<any, any, any>): Ensure | null {
  if (!is(argsShape, ArrayShape) || argsShape.operations.length !== 0 || argsShape.restShape !== null) {
    return null;
  }

  const { headShapes } = argsShape;
  const refs: unknown[] = [];

  let source = `if (arguments.length !== ${headShapes.length}) break valid;`;
  let argsSource = '';

  if (thisShape !== null) {
    source += createConvertSource(thisShape, 'self', 'break valid;', refs);
  }

  for (let i = 0; i < headShapes.length; ++i) {
    source += `let arg${i} = arguments[${i}];` + createConvertSource(headShapes[i], 'arg' + i, 'break valid;', refs);
    argsSource += ', arg' + i;
  }

  if (source.includes(UNCONVERTIBLE)) {
    return null;
  }

  let returnSource = '';

  if (returnShape !== null) {
    // The function is called once, so if the returned value cannot be converted, it is parsed by the shape
    const reject = `return ${toSource(parseValue, refs)}(${toSource(KEY_RETURN, refs)}, ${toSource(returnShape, refs)}, output, options);`;

    returnSource = createConvertSource(returnShape, 'value', reject, refs);

    if (returnSource.includes(UNCONVERTIBLE)) {
      returnSource = reject;
    }
  }

  return compile(
    `function (fn, ensuredFn, options) {
      return function () {
        valid: {
          let self = this;
          ${source}
          const output = fn.call(self${argsSource});
          let value = output;
          ${returnSource}
          return value;
        }
        return ensuredFn.apply(this, arguments);
      };
    }`,
    refs
  );
}

/**
 * Returns the source that replaces the `value` variable with the shape output. If there are issues, they are assigned
 * to the `result` variable and the `failed` block is left.
 */
function createParseSource(shape: Shape, refs: unknown[]): string {
  const { operations } = shape;

  if (operations.length === 0) {
    if (is(shape, PipeShape)) {
      return createParseSource(shape.inputShape, refs) + createParseSource(shape.outputShape, refs);
    }
    if (is(shape, ReplaceShape)) {
      return `
        if (${createEqualSource('value', shape.inputValue, refs)}) {
          value = ${toSource(shape.outputValue, refs)};
        } else {
          ${createParseSource(shape.baseShape, refs)}
        }`;
    }
    if (is(shape, ConvertShape)) {
      return `
        try {
          value = ${toSource(shape, refs)}.converter(value, options);
        } catch (error) {
          result = captureIssues(error);
          break failed;
        }`;
    }
    if (is(shape, ReadonlyShape)) {
      return `{
        const input = value;
        ${createParseSource(shape.baseShape, refs)}
        value =
          isObject(value) && value.constructor === Object && Object.getPrototypeOf(value) === Object.prototype
            ? Object.freeze(value === input ? { ...value } : value)
            : ${toSource(freezeOutput, refs)}(input, value);
      }`;
    }
  }

  const argsSource = '(value, options, nonce = nonce ?? nextNonce());';

  let source = createTypeSource(shape, 'value', 'break checked;', refs);

  if (source.includes(UNCONVERTIBLE)) {
    const apply = getApply(shape);

    return `
      result = ${apply === null ? toSource(shape, refs) + '._apply' : toSource(apply, refs)}${argsSource}
      ${createResultSource('')}`;
  }

  // The input must be preserved, since it is parsed from scratch if it is invalid
  const inputSource = isChanging(source, 'value') ? 'const input = value;' : '';

  for (let i = 0, isPure = true; i < operations.length; ++i) {
    const operation = operations[i];

    if (isPure && operation instanceof CheckOperation) {
      source += `if (!${toSource(operation.predicate, refs)}(value)) break checked;`;
    } else {
      source += createOperationSource(operations, i, refs);
      isPure = false;
    }
  }

  return `
    parsed: {
      ${inputSource}
      checked: {
        ${source}
        break parsed;
      }
      ${inputSource && 'value = input;'}
      result = ${toSource(shape, refs)}._apply${argsSource}
      ${createResultSource('')}
    }`;
}

/**
 * Returns the source that applies the operation to the `value` variable.
 */
function createOperationSource(operations: readonly Operation[], index: number, refs: unknown[]): string {
  const operation = operations[index];
  const argsSource = `(value, ${toSource(operation.param, refs)}, options);`;

  let restSource = '';

  if (index < operations.length - 1 && operation.tolerance !== 'abort') {
    const applyRest = composeOperations(operations.slice(index + 1));

    restSource = `if (!options.isEarlyReturn) result = ${toSource(applyRest, refs)}(value, value, options, result);`;
  }

  if (operation instanceof AlterOperation) {
    // The result isn't created, and the output isn't compared with the altered output
    return `
      try {
        value = ${toSource(operation.alterCallback, refs)}${argsSource}
      } catch (error) {
        result = captureIssues(error);
        ${restSource}
        break failed;
      }`;
  }

  return `
    try {
      result = ${toSource(operation.callback, refs)}${argsSource}
    } catch (error) {
      result = captureIssues(error);
    }
    ${createResultSource(restSource)}`;
}

/**
 * Returns the source that updates the `value` variable, or leaves the `failed` block if there are issues.
 */
function createResultSource(failedSource: string): string {
  return `
    if (result !== null) {
      if (isArray(result)) {
        ${failedSource}
        break failed;
      }
      value = result.value;
    }`;
}

/**
 * Returns the source that replaces the variable with the shape output without side effects.
 *
 * @param shape The shape that describes the input.
 * @param name The name of the variable that holds the input.
 * @param reject The statement that is executed if the input is invalid.
 * @param refs Values that are available in the source.
 */
function createConvertSource(shape: Shape, name: string, reject: string, refs: unknown[]): string {
  const { operations } = shape;

  let source = createTypeSource(shape, name, reject, refs);

  for (let i = 0; i < operations.length; ++i) {
    const operation = operations[i];

    source +=
      operation instanceof CheckOperation
        ? `if (!${toSource(operation.predicate, refs)}(${name})) ${reject}`
        : UNCONVERTIBLE;
  }
  return source;
}

/**
 * The same as {@link createConvertSource}, but operations are ignored.
 */
function createTypeSource(shape: Shape, name: string, reject: string, refs: unknown[]): string {
  const conditionSource = createConditionSource(shape, name, refs);
  const itemName = name + 'Item';

  // Coercion may turn invalid input into valid
  const rejectType = (shape as ArrayShape<any, any>).isCoercing ? reject + INEXACT : reject;

  if (conditionSource !== null) {
    const coerce = (shape as StringShape).isCoercing && valueTypes.find(type => is(shape, type.ctor))?.coerce;

    return `if (!(${conditionSource})) ${
      coerce ? `if ((${name} = ${toSource(coerce, refs)}(${name})) === NEVER) ${reject}` : rejectType
    }`;
  }

  if (is(shape, ObjectShape) || is(shape, UnionShape) || is(shape, CatchShape)) {
    const { convert, isConstant, isExact } = getConvert(shape);

    if (convert === null) {
      return UNCONVERTIBLE;
    }

    const callSource = `${toSource(convert, refs)}(${name})`;

    return `
      if (${isConstant ? callSource : `(${name} = ${callSource})`} === INVALID) ${isExact ? reject : reject + INEXACT}`;
  }

  if (is(shape, ArrayShape)) {
    const source = createItemsSource(shape, name, (itemShape, keySource) =>
      createChangeSource(
        itemName,
        `${name}[${keySource}]`,
        createConvertSource(itemShape, itemName, reject, refs),
        `if (${name} === ${name}Input) ${name} = ${name}.slice(0); ${name}[${keySource}] = ${itemName};`
      )
    );

    return `
      if (!(${createArrayConditionSource(shape, name)})) ${rejectType}
      ${isChanging(source, name) ? `{ const ${name}Input = ${name}; ${source} }` : source}`;
  }

  if (is(shape, SetShape)) {
    const source = createConvertSource(shape.valueShape, itemName, reject, refs);

    return isChanging(source, itemName)
      ? UNCONVERTIBLE
      : `if (!(${name} instanceof Set)) ${rejectType} for (const ${itemName} of ${name}) { ${source} }`;
  }

  if (is(shape, MapShape)) {
    const keySource = createConvertSource(shape.keyShape, name + 'Key', reject, refs);
    const source = createConvertSource(shape.valueShape, itemName, reject, refs);

    // Keys and values are iterated side by side, since an engine creates an array for each entry of a map
    return isChanging(keySource, name + 'Key') || isChanging(source, itemName)
      ? UNCONVERTIBLE
      : `
        if (!(${name} instanceof Map)) ${rejectType}
        {
          const ${name}Values = ${name}.values();

          for (const ${name}Key of ${name}.keys()) {
            const ${itemName} = ${name}Values.next().value;
            ${keySource}
            ${source}
          }
        }`;
  }

  if (is(shape, RecordShape)) {
    const keySource =
      shape.keysShape === anyKeyShape ? '' : createConvertSource(shape.keysShape, name + 'Key', reject, refs);
    const source = createConvertSource(shape.valuesShape, itemName, reject, refs);

    if (isChanging(keySource, name + 'Key')) {
      return UNCONVERTIBLE;
    }
    if (!isChanging(source, itemName)) {
      return `
        if (!isObject(${name})) ${reject}
        for (const ${name}Key in ${name}) { const ${itemName} = ${name}[${name}Key]; ${keySource} ${source} }`;
    }
    return `
      if (!isObject(${name})) ${reject}
      {
        const ${name}Input = ${name};
        let ${name}Index = 0;

        for (const ${name}Key in ${name}Input) {
          const ${itemName}Input = ${name}Input[${name}Key];
          let ${itemName} = ${itemName}Input;
          ${keySource}
          ${source}
          if (${name} === ${name}Input && !isEqual(${itemName}, ${itemName}Input)) {
            ${name} = cloneRecord(${name}Input, ${name}Index);
          }
          if (${name} !== ${name}Input) setProperty(${name}, ${name}Key, ${itemName});
          ++${name}Index;
        }
        if (${name} !== ${name}Input) ${name} = restorePrototype(${name}Input, ${name});
      }`;
  }

  if (is(shape, IntersectionShape)) {
    const source = shape.shapes.map((shape: Shape) => createConvertSource(shape, name, reject, refs)).join('');

    return isChanging(source, name) ? UNCONVERTIBLE : source;
  }

  if (is(shape, PipeShape)) {
    return (
      createConvertSource(shape.inputShape, name, reject, refs) +
      createConvertSource(shape.outputShape, name, reject, refs)
    );
  }

  if (is(shape, ReplaceShape)) {
    return `
      if (${createEqualSource(name, shape.inputValue, refs)}) {
        ${isEqual(shape.inputValue, shape.outputValue) ? '' : `${name} = ${toSource(shape.outputValue, refs)};`}
      } else {
        ${createConvertSource(shape.baseShape, name, reject, refs)}
      }`;
  }

  if (is(shape, DenyShape)) {
    const denySource = `if (${createEqualSource(name, shape.deniedValue, refs)}) ${reject}`;
    const source = createConvertSource(shape.baseShape, name, reject, refs);

    return denySource + source + (isChanging(source, name) ? denySource : '');
  }

  if (is(shape, InstanceShape)) {
    return `if (!(${name} instanceof ${toSource(shape.ctor, refs)})) ${reject}`;
  }

  return is(shape, Shape) ? '' : UNCONVERTIBLE;
}

/**
 * Returns `true` if the source updates the variable.
 */
function isChanging(source: string, name: string): boolean {
  return source.includes(name + ' = ');
}

/**
 * Returns the source that declares and updates the variable.
 *
 * @param name The name of the variable.
 * @param inputSource The initial value of the variable.
 * @param source The source that updates the variable.
 * @param changeSource The source that is executed if the variable was changed.
 */
function createChangeSource(name: string, inputSource: string, source: string, changeSource: string): string {
  if (!isChanging(source, name)) {
    return `{ const ${name} = ${inputSource}; ${source} }`;
  }
  return `{
    const ${name}Input = ${inputSource};
    let ${name} = ${name}Input;
    ${source}
    if (${createChangedConditionSource(name)}) { ${changeSource} }
  }`;
}

/**
 * Returns the condition that is `true` if the variable was changed, `NaN` is equal to itself.
 */
function createChangedConditionSource(name: string): string {
  return `${name} !== ${name}Input && (${name} === ${name} || ${name}Input === ${name}Input)`;
}

/**
 * Returns the source that iterates over items of the array.
 *
 * @param shape The shape that describes the array.
 * @param name The name of the variable that holds the array.
 * @param createItemSource Returns the source that is executed for each item.
 */
function createItemsSource(
  { headShapes, restShape }: ArrayShape<any, any>,
  name: string,
  createItemSource: (itemShape: Shape, keySource: string) => string
): string {
  const { length } = headShapes;
  const source = headShapes.map((shape: Shape, index: number) => createItemSource(shape, String(index))).join('');

  return restShape === null
    ? source
    : `
      ${source}
      for (let ${name}Index = ${length}; ${name}Index < ${name}.length; ++${name}Index)
        ${createItemSource(restShape, name + 'Index')}`;
}

/**
 * Returns the condition that is `true` if the input has the type of the shape, or `null` if there's no such condition.
 */
function createConditionSource(shape: Shape, input: string, refs: unknown[]): string | null {
  const valueType = valueTypes.find(type => is(shape, type.ctor));

  if (valueType !== undefined) {
    return valueType.getCondition(input);
  }
  if (is(shape, ConstShape)) {
    return createEqualSource(input, shape.value, refs);
  }
  if (is(shape, EnumShape)) {
    const { values } = shape;

    return values.length > MAX_COMPARISON_COUNT
      ? `${toSource(shape['_valueSet'], refs)}.has(${input})`
      : values.map(value => createEqualSource(input, value, refs)).join(' || ') || 'false';
  }
  if (is(shape, UnionShape)) {
    const sources = shape.shapes.map((shape: StringShape) =>
      shape.operations.length !== 0 || shape.isCoercing ? null : createConditionSource(shape, input, refs)
    );

    return sources.includes(null) ? null : sources.join(' || ') || 'false';
  }
  return null;
}

function createArrayConditionSource({ headShapes, restShape }: ArrayShape<any, any>, input: string): string {
  return `isArray(${input}) && ${input}.length ${restShape === null ? '===' : '>='} ${headShapes.length}`;
}

function createEqualSource(input: string, value: unknown, refs: unknown[]): string {
  return value !== value ? `${input} !== ${input}` : `${input} === ${toSource(value, refs)}`;
}

/**
 * Compiles the conversion of the shape type, operations are ignored.
 */
function compileConvert(shape: ObjectShape<any, any> | UnionShape<any> | CatchShape<any, any>) {
  const refs: unknown[] = [];

  let source;

  if (shape instanceof ObjectShape) {
    source = createObjectSource(shape, refs);
  } else if (shape instanceof UnionShape) {
    source = createUnionSource(shape, refs);
  } else {
    source = createConvertSource(shape.baseShape, 'output', `return output = ${toSource(shape.fallback, refs)};`, refs);

    if (typeof shape.fallback === 'function' || source.includes(INEXACT)) {
      source = UNCONVERTIBLE;
    }
  }

  return {
    convert: source.includes(UNCONVERTIBLE)
      ? null
      : (compile(`function (input) { let output = input; ${source} return output; }`, refs) as Convert),

    /**
     * `true` if valid input is never changed.
     */
    isConstant: !isChanging(source, 'output'),

    /**
     * `true` if valid input is never rejected.
     */
    isExact: !source.includes(INEXACT),
  };
}

function createObjectSource(shape: ObjectShape<any, any>, refs: unknown[]): string {
  const { keys, keysMode, valueShapes, restShape } = shape;
  const reject = 'return INVALID;';

  let source = `if (input === null || typeof input !== "object") ${reject}`;

  for (let i = 0; i < keys.length; ++i) {
    const itemSource = createConvertSource(valueShapes[i], 'item' + i, reject, refs);

    source += createPropertySource(keys[i], i, itemSource);
  }

  source += `if (isArray(input)) ${reject}`;

  if (restShape !== null) {
    const itemSource = createConvertSource(restShape, 'item', reject, refs);

    source += `
      for (const key in input) if (${createUnknownKeySource(keys, refs)})
        ${createChangeSource('item', 'input[key]', itemSource, cloneSource + 'setProperty(output, key, item);')}`;
  } else if (keysMode === 'exact') {
    source += `if (${toSource(getHasUnknownKeys(shape), refs)}(input)) ${reject}`;
  }
  return source + createOutputSource(shape, source, refs);
}

function createUnionSource(shape: UnionShape<any>, refs: unknown[]): string {
  const shapes: Shape[] = shape.shapes;
  const isObjectUnion = shapes.every(shape => shape instanceof ObjectShape);

  let source = '';

  for (let i = 0; i < shapes.length; ++i) {
    const optionSource = createConvertSource(shapes[i], 'output', 'break option;', refs);

    if (optionSource.includes(INEXACT)) {
      return UNCONVERTIBLE;
    }

    let lookupSource = '';

    if (!isObjectUnion && !is(shapes[i], ArrayShape) && createConditionSource(shapes[i], 'input', refs) === null) {
      // A union looks up options by the input type, so an object option isn't applied to a Date instance for example
      lookupSource = `if (${is(shapes[i], ObjectShape) || is(shapes[i], RecordShape) ? '!isPlainObject(input) && ' : ''}
        !${toSource(shape, refs)}._lookup(input).includes(${toSource(shapes[i], refs)})) break option;`;
    }

    source += `
      option: {
        ${optionSource}
        ${lookupSource}
        return output;
      }
      ${isChanging(optionSource, 'output') ? 'output = input;' : ''}`;
  }
  return source + 'return INVALID;';
}

/**
 * Compiles the function that returns `true` if an object has unknown keys.
 *
 * Usually, input keys have the same order as shape keys, so each key is compared with the next expected key first.
 */
function compileHasUnknownKeys(shape: ObjectShape<any, any>): (input: object) => boolean {
  const { keys } = shape;
  const refs: unknown[] = [];

  // The last key is followed by the first one, since an engine compares keys faster if they are always strings
  const expectedKeys = keys.concat(keys[0]);

  if (keys.length > MAX_COMPARISON_COUNT) {
    return compile(
      `function (input) {
        let index = 0;

        for (const key in input) {
          if (key !== ${toSource(expectedKeys, refs)}[index]) {
            index = ${toSource(shape['_keyIndices'], refs)}.get(key);

            if (index === undefined) return true;
          }
          ++index;
        }
        return false;
      }`,
      refs
    );
  }

  return compile(
    `function (input) {
      let ${expectedKeys.map((key, i) => `key${i} = ${toSource(key, refs)}`).join(', ')};

      for (const key in input) {
        if (key !== key0 && ${createUnknownKeySource(keys, refs)}) return true;
        ${keys.map((_key, i) => `key${i} = key${i + 1};`).join('')}
      }
      return false;
    }`,
    refs
  );
}

/**
 * Returns the condition that is `true` if the `key` variable holds an unknown key.
 */
function createUnknownKeySource(keys: readonly string[], refs: unknown[]): string {
  return keys.length > MAX_COMPARISON_COUNT
    ? `!${toSource(new Set(keys), refs)}.has(key)`
    : keys.map(key => `key !== ${toStringSource(key)}`).join(' && ') || 'true';
}

/**
 * The source that clones the input before the output is updated for the first time.
 */
const cloneSource = 'if (input === output) output = { ...input };';

/**
 * The source that restores the prototype of the cloned input after the output was updated for the last time.
 */
const restoreSource = `if (input !== output && (${notPlainObjectSource})) output = restoreClone(input, output);`;

/**
 * Returns the source that declares variables for the property of the input: `item0` holds the output value of the first
 * property, and `item0Input` holds its input value if they may differ.
 *
 * @param key The key of the property.
 * @param index The index of the property.
 * @param source The source that updates the variable that holds the output value.
 */
function createPropertySource(key: string, index: number, source: string): string {
  const name = 'item' + index;
  const keySource = toStringSource(key);

  return `
    ${
      isChanging(source, name)
        ? `const ${name}Input = input[${keySource}]; let ${name} = ${name}Input;`
        : `const ${name} = input[${keySource}];`
    }
    ${source}`;
}

/**
 * Returns `true` if the shape rejects `undefined`, so a valid object always has the property.
 */
function isRequired(shape: Shape): boolean {
  return (
    (is(shape, ObjectShape) || is(shape, ArrayShape) || createConditionSource(shape, 'input', []) !== null) &&
    !shape.accepts(undefined)
  );
}

/**
 * Returns the source that updates the output with values of known properties.
 *
 * @param shape The shape that describes the input.
 * @param source The source that declares variables for properties, see {@link createPropertySource}.
 * @param refs Values that are available in the source.
 */
function createOutputSource(shape: ObjectShape<any, any>, source: string, refs: unknown[]): string {
  const { keys, keysMode, restShape } = shape;

  const conditionSources: string[] = [];
  const setSources: string[] = [];

  for (let i = 0; i < keys.length; ++i) {
    const name = 'item' + i;

    if (isChanging(source, name + 'Input')) {
      conditionSources.push(createChangedConditionSource(name));
      setSources.push(createSetSource(keys[i], name));
    }
  }

  if (keysMode === 'stripped' && restShape === null) {
    conditionSources.push(`${toSource(getHasUnknownKeys(shape), refs)}(input)`);

    return `if (${conditionSources.join(' || ')}) { ${createStrippedOutputSource(shape)} }`;
  }
  if (setSources.length > 1) {
    // The input is cloned in one place, since an engine doesn't inline large functions
    for (let i = 0; i < setSources.length; ++i) {
      setSources[i] = `if (${conditionSources[i]}) ${setSources[i]}`;
    }
  }
  const outputSource =
    setSources.length === 0 ? '' : `if (${conditionSources.join(' || ')}) { ${cloneSource} ${setSources.join('')} }`;

  // The input may also be cloned by the source that parses indexed properties
  return outputSource + (isChanging(source + outputSource, 'output') ? restoreSource : '');
}

/**
 * Returns the source that creates the output that has only known properties.
 */
function createStrippedOutputSource({ keys, operations, valueShapes }: ObjectShape<any, any>): string {
  let hasSource = '';
  let conditionSource = '';
  let literalSource = '';
  let setSource = '';

  for (let i = 0; i < keys.length; ++i) {
    const keySource = toStringSource(keys[i]);

    // Operations may be applied to an invalid object, so any property may be absent
    if (operations.length !== 0 || !isRequired(valueShapes[i])) {
      hasSource += `const has${i} = item${i} !== undefined || ${keySource} in input;`;
      conditionSource += (conditionSource && ' && ') + 'has' + i;
      setSource += `if (has${i}) `;
    }
    // Computed keys are slow, so only the key that would set the prototype is computed
    literalSource += `${keys[i] === '__proto__' ? '["__proto__"]' : keySource}: item${i},`;
    setSource += createSetSource(keys[i], 'item' + i);
  }

  return `
    ${hasSource}
    ${conditionSource && `if (${conditionSource})`} output = { ${literalSource} };
    ${conditionSource && `else { output = {}; ${setSource} }`}
    if (${notPlainObjectSource}) output = restorePrototype(input, output);`;
}

/**
 * Returns the source that sets the property of the `output` variable, prevents prototype pollution.
 */
function createSetSource(key: string, valueSource: string): string {
  return key === '__proto__'
    ? `setProperty(output, "__proto__", ${valueSource});`
    : `output[${toStringSource(key)}] = ${valueSource};`;
}

/**
 * Compiles the function that parses the input that must be changed, or returns `null` if it is parsed by the shape.
 */
function compileApply(shape: Shape): Apply | null {
  if (is(shape, ObjectShape) && shape.restShape === null) {
    return compileApplyObject(shape, true);
  }
  if (is(shape, ArrayShape)) {
    return compileApplyArray(shape);
  }
  if (is(shape, UnionShape) && shape.operations.length === 0) {
    return compileApplyUnion(shape);
  }
  return null;
}

/**
 * @param shape The shape that parses the object.
 * @param isOptimistic If `true` then properties are converted without side effects where possible. If one of them is
 * invalid, the object is parsed from scratch, since user callbacks weren't called yet.
 */
function compileApplyObject(shape: ObjectShape<any, any>, isOptimistic: boolean): Apply {
  const { keys, keysMode, valueShapes } = shape;
  const refs: unknown[] = [];
  const shapeSource = toSource(shape, refs);
  const applyRest = applyRests[keysMode === 'exact' ? '_applyRestChecked' : '_applyRestUnchecked'];

  let convertSource = isOptimistic ? 'if (input === null || typeof input !== "object") break valid;' : '';
  let parseSource = '';
  let parsedCount = 0;

  for (let i = 0; i < keys.length; ++i) {
    const name = 'item' + i;
    const source = isOptimistic ? createConvertSource(valueShapes[i], name, 'break valid;', refs) : UNCONVERTIBLE;

    if (source.includes(UNCONVERTIBLE)) {
      const itemSource = createItemParseSource(valueShapes[i], name, toStringSource(keys[i]), refs);

      parseSource += createPropertySource(keys[i], i, itemSource);
      parsedCount++;
    } else {
      convertSource += createPropertySource(keys[i], i, source);
    }
  }

  if (isOptimistic) {
    convertSource += 'if (isArray(input)) break valid;';
  }
  if (keysMode === 'exact') {
    convertSource += `if (${toSource(getHasUnknownKeys(shape), refs)}(input)) break valid;`;

    if (parsedCount > 1) {
      // Issues are raised in the order of input keys
      convertSource += 'if (options.isEarlyReturn) break valid;';
      parseSource += 'if (issues !== null && issues.length !== 1) sortIssues(issues, input);';
    }
  }

  return compile(
    `function (input, options, nonce) {
      let output = input;
      let issues = null;
      let result;

      valid: {
        ${convertSource}
        ${parseSource}
        ${createReturnSource(shape, createOutputSource(shape, convertSource + parseSource, refs), refs)}
      }
      return ${isOptimistic ? `${shapeSource}._apply(` : `${toSource(applyRest, refs)}.call(${shapeSource}, `}input, options, nonce);
    }`,
    refs
  );
}

function compileApplyArray(shape: ArrayShape<any, any>): Apply {
  const refs: unknown[] = [];
  const source = createItemsSource(shape, 'input', (itemShape, keySource) =>
    createChangeSource(
      'item',
      `input[${keySource}]`,
      createItemParseSource(itemShape, 'item', keySource, refs),
      `if (input === output) output = input.slice(0); output[${keySource}] = item;`
    )
  );

  return compile(
    `function (input, options, nonce) {
      let output = input;
      let issues = null;
      let result;

      if (!(${createArrayConditionSource(shape, 'input')})) return ${toSource(shape, refs)}._apply(input, options, nonce);
      ${source}
      ${createReturnSource(shape, '', refs)}
    }`,
    refs
  );
}

function compileApplyUnion(shape: UnionShape<any>): Apply {
  const refs: unknown[] = [];
  const shapeSource = toSource(shape, refs);

  let source = '';

  for (const optionShape of new Set<Shape>(shape.shapes)) {
    source += `
      if (shapes[0] === ${toSource(optionShape, refs)}) {
        ${createParseSource(optionShape, refs)}
        return value === input ? null : { ok: true, value };
      }`;
  }

  return compile(
    `function (input, options, nonce) {
      const shapes = ${shapeSource}._lookup(input);
      let value = input;
      let result;

      failed: {
        if (shapes.length === 1) {
          ${source}
        }
        return ${shapeSource}._apply(input, options, nonce);
      }
      return result;
    }`,
    refs
  );
}

/**
 * Returns the source that replaces the variable with the output of the item shape, or updates issues.
 */
function createItemParseSource(itemShape: Shape, name: string, keySource: string, refs: unknown[]): string {
  return `
    passed: {
      failed: {
        let value = ${name};
        ${createParseSource(itemShape, refs)}
        ${name} = value;
        break passed;
      }
      issues = addIssues(issues, result, ${keySource});

      if (options.isEarlyReturn) {
        return issues;
      }
    }`;
}

/**
 * Returns the source that applies operations and returns the result.
 *
 * @param shape The shape that parses the input.
 * @param outputSource The source that updates the output, it is executed only if the output is used.
 * @param refs Values that are available in the source.
 */
function createReturnSource(shape: Shape, outputSource: string, refs: unknown[]): string {
  if (shape.operations.length !== 0) {
    return outputSource + `return ${toSource(shape, refs)}._applyOperations(input, output, options, issues);`;
  }
  return `
    if (issues !== null) return issues;
    ${outputSource}
    return input !== output ? { ok: true, value: output } : null;`;
}

/**
 * Adds issues that were raised for the item of the input.
 */
function addIssues(issues: Issue[] | null, itemIssues: Issue[], key: PropertyKey): Issue[] {
  unshiftIssuesPath(itemIssues, key);

  return concatIssues(issues, itemIssues);
}

/**
 * Sorts issues in the order of input keys, issues of absent keys are the last ones.
 */
function sortIssues(issues: Issue[], input: object): void {
  let index = 0;

  for (const key in input) {
    for (let i = index; i < issues.length; ++i) {
      const issue = issues[i];

      if (issue.path![0] !== key) {
        continue;
      }
      for (let j = i; j > index; --j) {
        issues[j] = issues[j - 1];
      }
      issues[index++] = issue;
    }
  }
}
