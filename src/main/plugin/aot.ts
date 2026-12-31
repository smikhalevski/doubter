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

import { coerceToBigInt } from '../coerce/bigint.ts';
import { coerceToBoolean } from '../coerce/boolean.ts';
import { coerceToDate } from '../coerce/date.ts';
import { NEVER } from '../coerce/never.ts';
import { coerceToNumber } from '../coerce/number.ts';
import { coerceToString } from '../coerce/string.ts';
import { unique } from '../internal/arrays.ts';
import { isArray, isEqual, isObject, isValidDate } from '../internal/lang.ts';
import {
  cloneRecord,
  defineReadonlyProperty,
  restoreClone,
  restorePrototype,
  setProperty,
} from '../internal/objects.ts';
import {
  AlterOperation,
  captureIssues,
  CheckOperation,
  cloneIssues,
  composeOperations,
  concatIssues,
  CustomOperation,
  defaultParseOptions,
  MAX_COMPARISON_COUNT,
  nextNonce,
  reduceMaxIssues,
  singleIssueParseOptions,
  unshiftIssuesPath,
} from '../internal/shapes.ts';
import { ArrayShape } from '../shape/ArrayShape.ts';
import { BigIntShape } from '../shape/BigIntShape.ts';
import { BooleanShape } from '../shape/BooleanShape.ts';
import { ConstShape } from '../shape/ConstShape.ts';
import { DateShape } from '../shape/DateShape.ts';
import { EnumShape } from '../shape/EnumShape.ts';
import { FunctionShape, KEY_RETURN, parseValue } from '../shape/FunctionShape.ts';
import { InstanceShape } from '../shape/InstanceShape.ts';
import { IntersectionShape } from '../shape/IntersectionShape.ts';
import { MapShape } from '../shape/MapShape.ts';
import { NeverShape } from '../shape/NeverShape.ts';
import { NumberShape } from '../shape/NumberShape.ts';
import { ObjectShape } from '../shape/ObjectShape.ts';
import { PromiseShape } from '../shape/PromiseShape.ts';
import { freezeOutput, ReadonlyShape } from '../shape/ReadonlyShape.ts';
import { anyKeyShape, RecordShape } from '../shape/RecordShape.ts';
import { SetShape } from '../shape/SetShape.ts';
import { CatchShape, ConvertShape, DenyShape, ExcludeShape, PipeShape, ReplaceShape, Shape } from '../shape/Shape.ts';
import { StringShape } from '../shape/StringShape.ts';
import { SymbolShape } from '../shape/SymbolShape.ts';
import type { Discriminator } from '../shape/UnionShape.ts';
import { acceptsObjects, getDiscriminator, getObjectShapes, UnionShape } from '../shape/UnionShape.ts';
import type { Issue, Operation, ParseOptions, Result } from '../types.ts';
import { ValidationError } from '../ValidationError.ts';

// The generated code works at three levels:
//
// - A conversion returns the output of a shape without side effects, or tells that the input is invalid. It checks
//   types and applies checks that were added by plugins, see CheckOperation.
// - Parsing replaces the `value` variable with the output of a shape, and calls user callbacks. Issues are assigned to
//   the `result` variable, and the `failed` block is left.
// - An application does the same as Shape._apply, it is used for shapes that cannot be converted.
//
// The input that is rejected by a conversion is parsed from scratch by the shape, which raises issues. If they aren't
// used, as in Shape.parseOrDefault, then the input is rejected right away.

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

interface Conversion {
  /**
   * The compiled conversion, or `null` if user callbacks must be called.
   */
  convert: Convert | null;

  /**
   * `true` if valid input is never changed.
   */
  keepsInput: boolean;

  /**
   * `true` if valid input may be rejected.
   */
  canRejectValid: boolean;
}

/**
 * The type of values that are checked with a condition.
 */
interface ValueType {
  ctor: abstract new (...args: any[]) => Shape;

  /**
   * Coerces the value to the type, or returns {@link NEVER} if coercion isn't possible.
   */
  coerce: ((input: any) => unknown) | null;

  /**
   * Returns the condition that is `true` if the variable holds a value of the type.
   */
  createConditionSource: (name: string) => string;
}

/**
 * The marker that is returned if the input is invalid.
 */
const INVALID = Symbol('invalid');

/**
 * The marker in the source of a conversion that is impossible, since user callbacks must be called.
 */
const MARKER_UNCONVERTIBLE = '/*unconvertible*/';

/**
 * The marker in the source of a conversion that may reject valid input.
 */
const MARKER_CAN_REJECT_VALID = '/*can_reject_valid*/';

/**
 * The condition that is `true` if the `input` variable holds a class instance. An engine knows the prototype after a
 * property is read, so its check is almost free then.
 */
const notPlainObjectSource = 'input.constructor !== Object || Object.getPrototypeOf(input) !== Object.prototype';

/**
 * The source that clones the input before the output is updated for the first time.
 */
const cloneSource = 'if (input === output) output = { ...input };';

/**
 * The source that restores the prototype of the cloned input after the output was updated for the last time.
 */
const restoreSource = `if (input !== output && (${notPlainObjectSource})) output = restoreClone(input, output);`;

/**
 * Values that are available in the generated code.
 */
const helpers = {
  addIssues,
  captureIssues,
  cloneIssues,
  cloneRecord,
  INVALID,
  isArray,
  isEqual,
  isObject,
  isValidDate,
  NEVER,
  nextNonce,
  reduceMaxIssues,
  restoreClone,
  restorePrototype,
  setProperty,
  sortIssues,
  ValidationError,
};

const valueTypes: ValueType[] = [
  { ctor: StringShape, coerce: coerceToString, createConditionSource: name => `typeof ${name} === "string"` },
  {
    ctor: NumberShape,
    coerce: coerceToNumber,
    createConditionSource: name => `typeof ${name} === "number" && ${name} === ${name}`,
  },
  { ctor: BooleanShape, coerce: coerceToBoolean, createConditionSource: name => `typeof ${name} === "boolean"` },
  { ctor: BigIntShape, coerce: coerceToBigInt, createConditionSource: name => `typeof ${name} === "bigint"` },
  { ctor: DateShape, coerce: coerceToDate, createConditionSource: name => `isValidDate(${name})` },
  { ctor: SymbolShape, coerce: null, createConditionSource: name => `typeof ${name} === "symbol"` },
  { ctor: PromiseShape, coerce: null, createConditionSource: name => `${name} instanceof Promise` },
  { ctor: NeverShape, coerce: null, createConditionSource: () => 'false' },
];

/**
 * Methods of {@link Shape} that are replaced with compiled ones.
 */
const parseMethods = ['parse', 'try', 'parseOrDefault'] as const;

/**
 * Methods of {@link ObjectShape} that are replaced with compiled ones.
 */
const applyMethods: Record<string, Apply> = {
  _applyShapeKeys: ObjectShape.prototype['_applyShapeKeys'],
  _applyInputKeys: ObjectShape.prototype['_applyInputKeys'],
};

const getConversion = memoize(compileConversion);

const getApply = memoize(compileApply);

const getHasUnknownKeys = memoize(compileHasUnknownKeys);

const getEnsure = memoize(compileEnsure);

try {
  // Throws if code evaluation isn't supported
  new Function('');

  for (let i = 0; i < parseMethods.length; ++i) {
    const key = parseMethods[i];
    const getter = Object.getOwnPropertyDescriptor(Shape.prototype, key)!.get!;

    Object.defineProperty(Shape.prototype, key, {
      configurable: true,

      get(this: Shape) {
        return this.isAsync ? getter.call(this) : defineReadonlyProperty(this, key, compileMethod(this, key));
      },
    });
  }

  for (const key in applyMethods) {
    Object.defineProperty(ObjectShape.prototype, key, {
      configurable: true,

      get(this: ObjectShape<any, any>) {
        const applyKeys = this.restShape === null ? compileApplyObject(this, false) : applyMethods[key];

        return defineReadonlyProperty(this, key, applyKeys);
      },
    });
  }

  const { ensure } = FunctionShape.prototype;

  FunctionShape.prototype.ensure = function (
    this: FunctionShape<any, any, any>,
    fn: Function,
    options = this['_parseOptions']
  ) {
    const ensuredFn = ensure.call(this, fn as any, options);
    const compiledEnsure = getEnsure(this);

    if (compiledEnsure === null) {
      return ensuredFn;
    }

    return compiledEnsure(fn, ensuredFn, options);
  } as typeof ensure;
} catch {
  // Shapes aren't compiled
}

function memoize<TShape extends Shape, TResult>(cb: (shape: TShape) => TResult): (shape: TShape) => TResult {
  const resultMap = new WeakMap<TShape, TResult>();

  return shape => {
    let value = resultMap.get(shape);

    if (value === undefined) {
      value = cb(shape);
      resultMap.set(shape, value);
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
 * Returns `true` if the source updates the variable.
 */
function isChanging(source: string, name: string): boolean {
  return source.includes(name + ' = ');
}

/**
 * Returns `true` if the shape is applied to the input in the same way as the given class.
 */
function isAppliedAs<TShape extends Shape>(
  shape: Shape,
  ctor: abstract new (...args: any[]) => TShape
): shape is TShape {
  return shape['_apply'] === ctor.prototype['_apply'];
}

/**
 * Returns `true` if the shape coerces the input to its type.
 */
function isCoercing(shape: Shape): boolean {
  return (shape as Shape & { isCoercing?: boolean }).isCoercing === true;
}

/**
 * Compiles {@link Shape.parse}, {@link Shape.try}, or {@link Shape.parseOrDefault}.
 */
function compileMethod(shape: Shape, key: 'parse' | 'try' | 'parseOrDefault'): any {
  const refs: unknown[] = [];

  let paramsSource = 'value';
  let defaultOptions = defaultParseOptions;
  let doneSource = 'return value;';
  let failedSource = 'throw new ValidationError(result);';

  if (key === 'try') {
    doneSource = 'return { ok: true, value };';
    failedSource = 'return { ok: false, issues: result };';
  } else if (key === 'parseOrDefault') {
    paramsSource = 'value, defaultValue';
    defaultOptions = singleIssueParseOptions;
    failedSource = 'return defaultValue;';
  }

  return compile(
    `function (${paramsSource}, options = ${toSource(defaultOptions, refs)}) {
      let nonce;
      let result;

      failed: {
        ${createParseSource(shape, refs, key === 'parseOrDefault')}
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
  if (!isAppliedAs(argsShape, ArrayShape) || argsShape.operations.length !== 0 || argsShape.restShape !== null) {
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

  if (source.includes(MARKER_UNCONVERTIBLE)) {
    return null;
  }

  let returnSource = '';

  if (returnShape !== null) {
    // The function is called once, so if the returned value cannot be converted, it is parsed by the shape
    const reject = `return ${toSource(parseValue, refs)}(${toSource(KEY_RETURN, refs)}, ${toSource(returnShape, refs)}, output, options);`;

    returnSource = createConvertSource(returnShape, 'value', reject, refs);

    if (returnSource.includes(MARKER_UNCONVERTIBLE)) {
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
 *
 * @param shape The shape that parses the value.
 * @param refs Values that are available in the source.
 * @param isSilent If `true` then issues aren't used, so the input that is rejected by a conversion doesn't raise them.
 */
function createParseSource(shape: Shape, refs: unknown[], isSilent = false): string {
  const { operations } = shape;

  if (operations.length === 0) {
    if (isAppliedAs(shape, PipeShape)) {
      return createParseSource(shape.inputShape, refs, isSilent) + createParseSource(shape.outputShape, refs, isSilent);
    }

    if (isAppliedAs(shape, ReplaceShape)) {
      return `
        if (${createEqualConditionSource('value', shape.inputValue, refs)}) {
          value = ${toSource(shape.outputValue, refs)};
        } else {
          ${createParseSource(shape.baseShape, refs, isSilent)}
        }`;
    }

    if (isAppliedAs(shape, ConvertShape)) {
      return `
        try {
          value = ${toSource(shape, refs)}.converter(value, options);
        } catch (error) {
          result = captureIssues(error);
          break failed;
        }`;
    }

    if (isAppliedAs(shape, ReadonlyShape)) {
      return createFreezeSource('value', createParseSource(shape.baseShape, refs, isSilent), refs);
    }
  }

  let source = createTypeSource(shape, 'value', 'break checked;', refs);

  if (source.includes(MARKER_UNCONVERTIBLE)) {
    const apply = getApply(shape);

    return createApplySource(apply === null ? toSource(shape, refs) + '._apply' : toSource(apply, refs));
  }

  // The input must be preserved, since it is parsed from scratch if it is invalid
  const inputSource = isChanging(source, 'value') ? 'const input = value;' : '';

  for (let i = 0, isPure = true; i < operations.length; ++i) {
    const operation = operations[i];

    if (isPure && operation instanceof CheckOperation) {
      source += `if (!${toSource(operation.predicate, refs)}(value)) break checked;`;
      continue;
    }

    // The input cannot be parsed from scratch after a user callback is called, so it raises issues from here on
    source += createOperationSource(operations, i, refs);
    isPure = false;
  }

  let rejectSource = 'break failed;';

  if (!isSilent || source.includes(MARKER_CAN_REJECT_VALID)) {
    rejectSource = (inputSource && 'value = input;') + createApplySource(toSource(shape, refs) + '._apply');
  }

  return `
    parsed: {
      ${inputSource}
      checked: {
        ${source}
        break parsed;
      }
      ${rejectSource}
    }`;
}

/**
 * Returns the source that updates the variable and freezes its value. The value that wasn't updated is cloned first.
 *
 * Plain objects are frozen in place, since a function call is slower.
 *
 * @param name The name of the variable.
 * @param source The source that updates the variable.
 * @param refs Values that are available in the source.
 */
function createFreezeSource(name: string, source: string, refs: unknown[]): string {
  return `{
    const ${name}Input = ${name};
    ${source}
    ${name} = isObject(${name}) && ${name}.constructor === Object && Object.getPrototypeOf(${name}) === Object.prototype
      ? Object.freeze(${name} === ${name}Input ? { ...${name} } : ${name})
      : ${toSource(freezeOutput, refs)}(${name}Input, ${name});
  }`;
}

/**
 * Returns the source that replaces the `value` variable with the output of the function, see {@link Apply}.
 */
function createApplySource(applySource: string): string {
  return `
    result = ${applySource}(value, options, nonce = nonce ?? nextNonce());
    ${createResultSource('')}`;
}

/**
 * Returns the source that applies the operation to the `value` variable.
 */
function createOperationSource(operations: readonly Operation[], index: number, refs: unknown[]): string {
  const operation = operations[index];
  const argsSource = `(value, ${toSource(operation.param, refs)}, options);`;

  let failedSource = '';

  if (index < operations.length - 1 && operation.tolerance !== 'abort') {
    // Operations that follow the failed one may raise more issues
    const applyOperations = composeOperations(operations.slice(index + 1));

    failedSource = `
      if (options.maxIssues !== undefined && result.length >= options.maxIssues) break failed;
      result = ${toSource(applyOperations, refs)}(value, value, options, result);`;
  }

  if (operation instanceof AlterOperation) {
    // The result isn't created, and the output isn't compared with the altered output
    return `
      try {
        value = ${toSource(operation.alterCallback, refs)}${argsSource}
      } catch (error) {
        result = captureIssues(error);
        ${failedSource}
        break failed;
      }`;
  }

  const cloneIssuesSource =
    operation instanceof CustomOperation ? 'if (result !== null && isArray(result)) result = cloneIssues(result);' : '';

  return `
    try {
      result = ${toSource(operation.callback, refs)}${argsSource}
      ${cloneIssuesSource}
    } catch (error) {
      result = captureIssues(error);
    }
    ${createResultSource(failedSource)}`;
}

/**
 * Returns the source that updates the `value` variable, or leaves the `failed` block if there are issues.
 *
 * @param failedSource The source that is executed if there are issues.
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

    if (operation instanceof CheckOperation) {
      source += `if (!${toSource(operation.predicate, refs)}(${name})) ${reject}`;
    } else {
      source += MARKER_UNCONVERTIBLE;
    }
  }

  return source;
}

/**
 * The same as {@link createConvertSource}, but operations are ignored.
 */
function createTypeSource(shape: Shape, name: string, reject: string, refs: unknown[]): string {
  const conditionSource = createConditionSource(shape, name, refs);
  const itemName = name + 'Item';
  const keyName = name + 'Key';

  // Coercion may turn invalid input into valid
  const rejectType = isCoercing(shape) ? reject + MARKER_CAN_REJECT_VALID : reject;

  if (conditionSource !== null) {
    const coerce = isCoercing(shape) && getValueType(shape)?.coerce;

    if (coerce) {
      return `if (!(${conditionSource})) if ((${name} = ${toSource(coerce, refs)}(${name})) === NEVER) ${reject}`;
    }

    return `if (!(${conditionSource})) ${rejectType}`;
  }

  if (isAppliedAs(shape, ObjectShape) || isAppliedAs(shape, UnionShape) || isAppliedAs(shape, CatchShape)) {
    const { convert, keepsInput, canRejectValid } = getConversion(shape);

    if (convert === null) {
      return MARKER_UNCONVERTIBLE;
    }

    const callSource = `${toSource(convert, refs)}(${name})`;
    const outputSource = keepsInput ? callSource : `(${name} = ${callSource})`;

    return `
      if (${outputSource} === INVALID) ${canRejectValid ? reject + MARKER_CAN_REJECT_VALID : reject}`;
  }

  if (isAppliedAs(shape, ArrayShape)) {
    const source = createItemsSource(shape, name, (itemShape, keySource) =>
      createItemSource(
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

  if (isAppliedAs(shape, SetShape)) {
    const source = createConvertSource(shape.valueShape, itemName, reject, refs);

    if (isChanging(source, itemName)) {
      return MARKER_UNCONVERTIBLE;
    }

    return `if (!(${name} instanceof Set)) ${rejectType} for (const ${itemName} of ${name}) { ${source} }`;
  }

  if (isAppliedAs(shape, MapShape)) {
    const keyConvertSource = createConvertSource(shape.keyShape, keyName, reject, refs);
    const source = createConvertSource(shape.valueShape, itemName, reject, refs);

    if (isChanging(keyConvertSource, keyName) || isChanging(source, itemName)) {
      return MARKER_UNCONVERTIBLE;
    }

    // Keys and values are iterated side by side, since an engine creates an array for each entry of a map
    return `
      if (!(${name} instanceof Map)) ${rejectType}
      {
        const ${name}Values = ${name}.values();

        for (const ${keyName} of ${name}.keys()) {
          const ${itemName} = ${name}Values.next().value;
          ${keyConvertSource}
          ${source}
        }
      }`;
  }

  if (isAppliedAs(shape, RecordShape)) {
    const keyConvertSource =
      shape.keyShape === anyKeyShape ? '' : createConvertSource(shape.keyShape, keyName, reject, refs);
    const source = createConvertSource(shape.valueShape, itemName, reject, refs);

    if (isChanging(keyConvertSource, keyName)) {
      return MARKER_UNCONVERTIBLE;
    }

    if (!isChanging(source, itemName)) {
      return `
        if (!isObject(${name})) ${reject}
        for (const ${keyName} in ${name}) { const ${itemName} = ${name}[${keyName}]; ${keyConvertSource} ${source} }`;
    }

    return `
      if (!isObject(${name})) ${reject}
      {
        const ${name}Input = ${name};
        let ${name}Index = 0;

        for (const ${keyName} in ${name}Input) {
          const ${itemName}Input = ${name}Input[${keyName}];
          let ${itemName} = ${itemName}Input;
          ${keyConvertSource}
          ${source}
          if (${name} === ${name}Input && !isEqual(${itemName}, ${itemName}Input)) {
            ${name} = cloneRecord(${name}Input, ${name}Index);
          }
          if (${name} !== ${name}Input) setProperty(${name}, ${keyName}, ${itemName});
          ++${name}Index;
        }
        if (${name} !== ${name}Input) ${name} = restorePrototype(${name}Input, ${name});
      }`;
  }

  if (isAppliedAs(shape, IntersectionShape)) {
    const { shapes } = shape;

    let source = '';

    for (let i = 0; i < shapes.length; ++i) {
      source += createConvertSource(shapes[i], name, reject, refs);
    }

    return isChanging(source, name) ? MARKER_UNCONVERTIBLE : source;
  }

  if (isAppliedAs(shape, PipeShape)) {
    return (
      createConvertSource(shape.inputShape, name, reject, refs) +
      createConvertSource(shape.outputShape, name, reject, refs)
    );
  }

  if (isAppliedAs(shape, ReplaceShape)) {
    return `
      if (${createEqualConditionSource(name, shape.inputValue, refs)}) {
        ${isEqual(shape.inputValue, shape.outputValue) ? '' : `${name} = ${toSource(shape.outputValue, refs)};`}
      } else {
        ${createConvertSource(shape.baseShape, name, reject, refs)}
      }`;
  }

  if (isAppliedAs(shape, DenyShape)) {
    const denySource = `if (${createEqualConditionSource(name, shape.deniedValue, refs)}) ${reject}`;
    const source = createConvertSource(shape.baseShape, name, reject, refs);

    return denySource + source + (isChanging(source, name) ? denySource : '');
  }

  if (isAppliedAs(shape, ExcludeShape)) {
    const excludedName = name + 'Excluded';
    const source = createConvertSource(shape.excludedShape, excludedName, `break ${excludedName}Checked;`, refs);

    if (source.includes(MARKER_CAN_REJECT_VALID)) {
      // The excluded shape may accept the output that is rejected by its conversion
      return MARKER_UNCONVERTIBLE;
    }

    return `
      ${createConvertSource(shape.baseShape, name, reject, refs)}
      ${excludedName}Checked: {
        ${createVariableSource(excludedName, name, source)}
        ${reject}
      }`;
  }

  if (isAppliedAs(shape, ReadonlyShape)) {
    return createFreezeSource(name, createConvertSource(shape.baseShape, name, reject, refs), refs);
  }

  if (isAppliedAs(shape, InstanceShape)) {
    return `if (!(${name} instanceof ${toSource(shape.ctor, refs)})) ${reject}`;
  }

  return isAppliedAs(shape, Shape) ? '' : MARKER_UNCONVERTIBLE;
}

/**
 * Returns the source that declares the variable and updates it. If the variable is updated, its initial value is held
 * by the variable with the `Input` suffix.
 *
 * @param name The name of the variable.
 * @param inputSource The initial value of the variable.
 * @param source The source that updates the variable.
 */
function createVariableSource(name: string, inputSource: string, source: string): string {
  if (isChanging(source, name)) {
    return `const ${name}Input = ${inputSource}; let ${name} = ${name}Input; ${source}`;
  }

  return `const ${name} = ${inputSource}; ${source}`;
}

/**
 * Returns the block that declares the variable that holds an item, updates it, and handles its change.
 *
 * @param name The name of the variable.
 * @param inputSource The initial value of the variable.
 * @param source The source that updates the variable.
 * @param changeSource The source that is executed if the variable was changed.
 */
function createItemSource(name: string, inputSource: string, source: string, changeSource: string): string {
  return `{
    ${createVariableSource(name, inputSource, source)}
    ${isChanging(source, name) ? `if (${createChangedConditionSource(name)}) { ${changeSource} }` : ''}
  }`;
}

/**
 * Returns the source that iterates over items of the array.
 *
 * @param shape The shape that describes the array.
 * @param name The name of the variable that holds the array.
 * @param cb Returns the source that is executed for each item.
 */
function createItemsSource(
  { headShapes, restShape }: ArrayShape<any, any>,
  name: string,
  cb: (itemShape: Shape, keySource: string) => string
): string {
  const source = headShapes.map((itemShape: Shape, index: number) => cb(itemShape, String(index))).join('');

  if (restShape === null) {
    return source;
  }

  return `
    ${source}
    for (let ${name}Index = ${headShapes.length}; ${name}Index < ${name}.length; ++${name}Index)
      ${cb(restShape, name + 'Index')}`;
}

/**
 * Returns the condition that is `true` if the variable holds a value of the shape type, or `null` if there's no such
 * condition.
 */
function createConditionSource(shape: Shape, name: string, refs: unknown[]): string | null {
  const valueType = getValueType(shape);

  if (valueType !== undefined) {
    return valueType.createConditionSource(name);
  }

  if (isAppliedAs(shape, FunctionShape) && !shape.isStrict) {
    return `typeof ${name} === "function"`;
  }

  if (isAppliedAs(shape, ConstShape)) {
    return createEqualConditionSource(name, shape.value, refs);
  }

  if (isAppliedAs(shape, EnumShape)) {
    const { values } = shape;

    if (values.length > MAX_COMPARISON_COUNT) {
      return `${toSource(shape['_valueSet'], refs)}.has(${name})`;
    }

    return values.map(value => createEqualConditionSource(name, value, refs)).join(' || ') || 'false';
  }

  if (isAppliedAs(shape, UnionShape)) {
    const sources = shape.shapes.map((optionShape: Shape) => {
      if (optionShape.operations.length !== 0 || isCoercing(optionShape)) {
        return null;
      }

      return createConditionSource(optionShape, name, refs);
    });

    return sources.includes(null) ? null : sources.join(' || ') || 'false';
  }

  return null;
}

/**
 * Returns `true` if the shape accepts only values that are among its {@link Shape.inputs}, which isn't the case for
 * a shape that has a fallback for example.
 */
function acceptsOnlyInputs(shape: Shape): boolean {
  if (isAppliedAs(shape, ReplaceShape) || isAppliedAs(shape, DenyShape)) {
    return acceptsOnlyInputs(shape.baseShape);
  }
  if (isAppliedAs(shape, PipeShape)) {
    return acceptsOnlyInputs(shape.inputShape);
  }

  // The type that is checked with a condition accepts nothing but the inputs of the shape
  return isAppliedAs(shape, ArrayShape) || createConditionSource(shape, '', []) !== null;
}

/**
 * Returns the type of values that the shape accepts, or `undefined` if there's no such type among {@link valueTypes}.
 */
function getValueType(shape: Shape): ValueType | undefined {
  return valueTypes.find(valueType => isAppliedAs(shape, valueType.ctor));
}

/**
 * Returns the condition that is `true` if the variable holds an array that has the length of the shape type.
 */
function createArrayConditionSource({ headShapes, restShape }: ArrayShape<any, any>, name: string): string {
  return `isArray(${name}) && ${name}.length ${restShape === null ? '===' : '>='} ${headShapes.length}`;
}

/**
 * Returns the condition that is `true` if the variable is equal to the value, `NaN` is equal to itself.
 */
function createEqualConditionSource(name: string, value: unknown, refs: unknown[]): string {
  return value !== value ? `${name} !== ${name}` : `${name} === ${toSource(value, refs)}`;
}

/**
 * Returns the condition that is `true` if the variable was changed, `NaN` is equal to itself.
 */
function createChangedConditionSource(name: string): string {
  return `${name} !== ${name}Input && (${name} === ${name} || ${name}Input === ${name}Input)`;
}

/**
 * Returns the condition that is `true` if the `key` variable holds an unknown key.
 */
function createUnknownKeyConditionSource(keys: readonly string[], refs: unknown[]): string {
  if (keys.length > MAX_COMPARISON_COUNT) {
    return `!${toSource(new Set(keys), refs)}.has(key)`;
  }

  return keys.map(key => `key !== ${toStringSource(key)}`).join(' && ') || 'true';
}

/**
 * Compiles the conversion of the shape type, operations are ignored.
 */
function compileConversion(shape: ObjectShape<any, any> | UnionShape<any> | CatchShape<any, any>): Conversion {
  const refs: unknown[] = [];

  let source;

  if (isAppliedAs(shape, ObjectShape)) {
    source = createObjectConvertSource(shape, refs);
  } else if (isAppliedAs(shape, UnionShape)) {
    source = createUnionConvertSource(shape, refs);
  } else {
    source = createCatchConvertSource(shape, refs);
  }

  let convert = null;

  if (!source.includes(MARKER_UNCONVERTIBLE)) {
    convert = compile(`function (input) { let output = input; ${source} return output; }`, refs);
  }

  return {
    convert,
    keepsInput: !isChanging(source, 'output'),
    canRejectValid: source.includes(MARKER_CAN_REJECT_VALID),
  };
}

/**
 * Returns the source that converts the `input` variable to the `output` variable, or returns {@link INVALID}.
 */
function createObjectConvertSource(shape: ObjectShape<any, any>, refs: unknown[]): string {
  const { keys, keysMode, valueShapes, restShape } = shape;
  const reject = 'return INVALID;';

  let source = `if (input === null || typeof input !== "object") ${reject}`;

  for (let i = 0; i < keys.length; ++i) {
    const name = 'item' + i;

    source += createVariableSource(
      name,
      `input[${toStringSource(keys[i])}]`,
      createConvertSource(valueShapes[i], name, reject, refs)
    );
  }

  source += `if (isArray(input)) ${reject}`;

  if (restShape !== null) {
    const itemSource = createConvertSource(restShape, 'item', reject, refs);

    source += `
      for (const key in input) if (${createUnknownKeyConditionSource(keys, refs)})
        ${createItemSource('item', 'input[key]', itemSource, cloneSource + 'setProperty(output, key, item);')}`;
  } else if (keysMode === 'exact') {
    source += `if (${toSource(getHasUnknownKeys(shape), refs)}(input)) ${reject}`;
  }

  return source + createOutputSource(shape, source, refs);
}

/**
 * The same as {@link createObjectConvertSource}, the output of the first option that converts the input is returned.
 */
function createUnionConvertSource(shape: UnionShape<any>, refs: unknown[]): string {
  const shapes = unique<Shape>(shape.shapes);
  const discriminator = getDiscriminator(shapes);
  const optionSources = [];

  if (discriminator !== null) {
    optionSources.push(createDiscriminatedOptionsSource(shape, getObjectShapes(shapes), discriminator, refs));
  }

  for (let i = 0; i < shapes.length; ++i) {
    if (discriminator === null || !(shapes[i] instanceof ObjectShape)) {
      optionSources.push(createOptionSource(shape, shapes[i], refs));
    }
  }

  let source = '';

  for (let i = 0; i < optionSources.length; ++i) {
    source += `
      option: { ${optionSources[i]} }
      ${isChanging(optionSources[i], 'output') ? 'output = input;' : ''}`;
  }

  // The option that rejects valid input must not give way to the next one
  return source.includes(MARKER_CAN_REJECT_VALID) ? MARKER_UNCONVERTIBLE : source + 'return INVALID;';
}

/**
 * Returns the source that returns the output of the option, or leaves the `option` block if the input is rejected.
 */
function createOptionSource(shape: UnionShape<any>, optionShape: Shape, refs: unknown[]): string {
  const source = createConvertSource(optionShape, 'output', 'break option;', refs);
  const isObjectUnion = shape.shapes.every((unionShape: Shape) => unionShape instanceof ObjectShape);

  if (isObjectUnion || acceptsOnlyInputs(optionShape)) {
    return source + 'return output;';
  }

  // The option may convert an input that the union doesn't apply it to: an object shape accepts a Date instance.
  // The lookup is slow, so it is skipped for plain objects.
  return `
    ${source}
    if (
      ${acceptsObjects(optionShape) ? `(input == null || ${notPlainObjectSource}) &&` : ''}
      !${toSource(shape, refs)}._lookup(input).includes(${toSource(optionShape, refs)})
    ) {
      break option;
    }
    return output;`;
}

/**
 * The same as {@link createOptionSource}, but the option is picked among object shapes with the discriminator.
 */
function createDiscriminatedOptionsSource(
  shape: UnionShape<any>,
  objectShapes: readonly Shape[],
  { key, valueGroups }: Discriminator,
  refs: unknown[]
): string {
  const optionIndexMap = new Map<unknown, number>();

  let source = '';
  let lookupSource = '';
  let comparisonCount = 0;

  for (let i = 0; i < objectShapes.length; ++i) {
    const values = valueGroups[i];
    const optionSource = createOptionSource(shape, objectShapes[i], refs);

    comparisonCount += values.length;

    // A case label is never equal to NaN
    if (comparisonCount <= MAX_COMPARISON_COUNT && !values.includes(NaN)) {
      source += values.map(value => `case ${toSource(value, refs)}: `).join('') + optionSource;
      continue;
    }

    for (let j = 0; j < values.length; ++j) {
      optionIndexMap.set(values[j], i);
    }

    lookupSource += `case ${i}: ${optionSource}`;
  }

  if (lookupSource !== '') {
    source += `default: switch (${toSource(optionIndexMap, refs)}.get(value)) { ${lookupSource} }`;
  }

  return `
    if (input === null || typeof input !== "object") break option;
    const value = input[${toStringSource(key)}];
    switch (value) { ${source} }`;
}

/**
 * The same as {@link createObjectConvertSource}, the fallback is returned if the input is invalid.
 */
function createCatchConvertSource(shape: CatchShape<any, any>, refs: unknown[]): string {
  const { baseShape, fallback } = shape;

  // The fallback is assigned, so the source is seen as the one that changes the output
  const source = createConvertSource(baseShape, 'output', `return output = ${toSource(fallback, refs)};`, refs);

  // A callback receives issues, and valid input must not be replaced with a fallback
  return typeof fallback === 'function' || source.includes(MARKER_CAN_REJECT_VALID) ? MARKER_UNCONVERTIBLE : source;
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
            index = ${toSource(shape['_keyIndexMap'], refs)}.get(key);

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
        if (key !== key0 && ${createUnknownKeyConditionSource(keys, refs)}) return true;
        ${keys.map((_key, i) => `key${i} = key${i + 1};`).join('')}
      }
      return false;
    }`,
    refs
  );
}

/**
 * Returns `true` if the shape rejects `undefined`, so a valid object always has the property.
 */
function isRequired(shape: Shape): boolean {
  return (isAppliedAs(shape, ObjectShape) || acceptsOnlyInputs(shape)) && !shape.accepts(undefined);
}

/**
 * Returns the source that updates the output with values of known properties.
 *
 * @param shape The shape that describes the input.
 * @param source The source that declares variables for properties: `item0` holds the output value of the first
 * property, and `item0Input` holds its input value if they may differ, see {@link createVariableSource}.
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
      setSources.push(createSetPropertySource(keys[i], name));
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

  // The input may also be cloned by the source that converts unknown properties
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
    setSource += createSetPropertySource(keys[i], 'item' + i);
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
function createSetPropertySource(key: string, valueSource: string): string {
  if (key === '__proto__') {
    return `setProperty(output, "__proto__", ${valueSource});`;
  }

  return `output[${toStringSource(key)}] = ${valueSource};`;
}

/**
 * Compiles the function that parses the input that must be changed, or returns `null` if it is parsed by the shape.
 */
function compileApply(shape: Shape): Apply | null {
  if (isAppliedAs(shape, ObjectShape) && shape.restShape === null) {
    return compileApplyObject(shape, true);
  }
  if (isAppliedAs(shape, ArrayShape)) {
    return compileApplyArray(shape);
  }
  if (isAppliedAs(shape, UnionShape) && shape.operations.length === 0) {
    return compileApplyUnion(shape);
  }
  return null;
}

/**
 * Compiles the function that parses the object that has no rest shape.
 *
 * @param shape The shape that parses the object.
 * @param isOptimistic If `true` then properties are converted without side effects where possible. If one of them is
 * invalid, the object is parsed from scratch, since user callbacks weren't called yet.
 */
function compileApplyObject(shape: ObjectShape<any, any>, isOptimistic: boolean): Apply {
  const { keys, keysMode, valueShapes } = shape;
  const refs: unknown[] = [];
  const shapeSource = toSource(shape, refs);
  const applyKeys = applyMethods[keysMode === 'exact' ? '_applyInputKeys' : '_applyShapeKeys'];

  let convertSource = isOptimistic ? 'if (input === null || typeof input !== "object") break valid;' : '';
  let parseSource = '';
  let parsedCount = 0;

  for (let i = 0; i < keys.length; ++i) {
    const name = 'item' + i;
    const keySource = toStringSource(keys[i]);
    const source = isOptimistic
      ? createConvertSource(valueShapes[i], name, 'break valid;', refs)
      : MARKER_UNCONVERTIBLE;

    if (!source.includes(MARKER_UNCONVERTIBLE)) {
      convertSource += createVariableSource(name, `input[${keySource}]`, source);
      continue;
    }

    parseSource += createVariableSource(
      name,
      `input[${keySource}]`,
      createItemParseSource(valueShapes[i], name, keySource, refs)
    );
    ++parsedCount;
  }

  if (isOptimistic) {
    convertSource += 'if (isArray(input)) break valid;';
  }

  if (keysMode === 'exact') {
    convertSource += `if (${toSource(getHasUnknownKeys(shape), refs)}(input)) break valid;`;

    if (parsedCount > 1) {
      // Issues are raised in the order of input keys, so the shape parses the object if the number of issues is limited
      convertSource += 'if (shapeOptions.maxIssues !== undefined) break valid;';
      parseSource += 'if (issues !== null && issues.length !== 1) sortIssues(issues, input);';
    }
  }

  const returnSource = createReturnSource(shape, createOutputSource(shape, convertSource + parseSource, refs), refs);

  // The object that cannot be parsed by the compiled code is parsed by the shape
  const applySource = isOptimistic ? `${shapeSource}._apply(` : `${toSource(applyKeys, refs)}.call(${shapeSource}, `;

  return compile(
    `function (input, shapeOptions, nonce) {
      let options = shapeOptions;
      let output = input;
      let issues = null;
      let result;

      valid: {
        ${convertSource}
        ${parseSource}
        ${returnSource}
      }
      return ${applySource}input, shapeOptions, nonce);
    }`,
    refs
  );
}

/**
 * Compiles the function that parses the array.
 */
function compileApplyArray(shape: ArrayShape<any, any>): Apply {
  const refs: unknown[] = [];

  const source = createItemsSource(shape, 'input', (itemShape, keySource) =>
    createItemSource(
      'item',
      `input[${keySource}]`,
      createItemParseSource(itemShape, 'item', keySource, refs),
      `if (input === output) output = input.slice(0); output[${keySource}] = item;`
    )
  );

  return compile(
    `function (input, shapeOptions, nonce) {
      let options = shapeOptions;
      let output = input;
      let issues = null;
      let result;

      if (!(${createArrayConditionSource(shape, 'input')})) return ${toSource(shape, refs)}._apply(input, shapeOptions, nonce);
      ${source}
      ${createReturnSource(shape, '', refs)}
    }`,
    refs
  );
}

/**
 * Compiles the function that parses the input with the option, if the union looks up exactly one.
 */
function compileApplyUnion(shape: UnionShape<any>): Apply {
  const shapes = unique<Shape>(shape.shapes);
  const refs: unknown[] = [];
  const shapeSource = toSource(shape, refs);

  let source = '';

  for (let i = 0; i < shapes.length; ++i) {
    source += `
      if (shapes[0] === ${toSource(shapes[i], refs)}) {
        ${createParseSource(shapes[i], refs)}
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
 *
 * The `shapeOptions` variable holds options of the shape that has items. Items are parsed with the `options` variable:
 * its limit of issues is reduced after issues are raised, see {@link reduceMaxIssues}.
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

      if (shapeOptions.maxIssues !== undefined) {
        if (issues.length >= shapeOptions.maxIssues) return issues;
        options = reduceMaxIssues(shapeOptions, options, issues.length);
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
    return outputSource + `return ${toSource(shape, refs)}._applyOperations(input, output, shapeOptions, issues);`;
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
