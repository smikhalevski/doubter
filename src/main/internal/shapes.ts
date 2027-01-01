import { ERROR_SYNC_UNSUPPORTED } from '../constants.ts';
import type { AnyShape, DeepPartialProtocol, DeepPartialShape, InferOutput, Shape } from '../shape/Shape.ts';
import type {
  CheckResult,
  Issue,
  IssueOptions,
  Message,
  Ok,
  Operation,
  OperationCallback,
  OperationTolerance,
  ParseOptions,
  Result,
} from '../types.ts';
import { createIssue } from '../utils.ts';
import { ValidationError } from '../ValidationError.ts';
import { isArray, isEqual, isObjectLike } from './lang.ts';

export type Promisify<T> = Promise<Awaited<T>>;

export type Awaitable<T> = Awaited<T> extends T ? Promise<T> | T : T;

export type InferOrDefault<
  TShape extends AnyShape | null,
  TInferSide extends '$inferInput' | '$inferOutput',
  TDefaultValue = any,
> = TShape extends null | undefined ? TDefaultValue : NonNullable<TShape>[TInferSide];

/**
 * Applies operations to the output of a shape.
 *
 * @param input The shape input.
 * @param output The shape output.
 * @param options Parsing options.
 * @param issues The array of issues raised so far, or `null` if there are no issues.
 * @returns The result, or a promise if an async operation was applied.
 */
type ApplyOperations = (
  input: unknown,
  output: unknown,
  options: ParseOptions,
  issues: Issue[] | null
) => Result | Promise<Result>;

/**
 * The maximum number of values that are compared one by one. If there are more values, a lookup is faster.
 */
export const MAX_COMPARISON_COUNT = 12;

/**
 * Nonce is required to distinguish parallel invocations of async parsing.
 */
let nonce = -1;

export function nextNonce(): number {
  // The mask keeps the nonce a small integer, since engines are slower with larger numbers
  return (nonce = (nonce + 1) & 0x3fffffff);
}

/**
 * For test purposes only!
 */
export function resetNonce(): void {
  nonce = -1;
}

/**
 * Default parsing options, shared between parse calls to avoid excessive allocations.
 *
 * {@link ParseOptions.maxIssues} is omitted, so there's no limit, see {@link reduceMaxIssues}.
 */
export const defaultParseOptions: ParseOptions = Object.freeze({});

/**
 * Default parsing options of methods that don't return issues.
 */
export const singleIssueParseOptions: ParseOptions = Object.freeze({ maxIssues: 1 });

export function ok<T>(value: T): Ok<T> {
  return { ok: true, value };
}

export function areAsyncShapes(shapes: readonly AnyShape[]): boolean {
  for (let i = 0; i < shapes.length; ++i) {
    if (shapes[i].isAsync) {
      return true;
    }
  }

  return false;
}

/**
 * Converts the shape to its deep partial alternative if shape implements {@link DeepPartialProtocol}, or returns
 * the shape as is.
 */
export function toDeepPartialShape<TShape extends AnyShape & Partial<DeepPartialProtocol<any>>>(
  shape: TShape
): DeepPartialShape<TShape> {
  return typeof shape.deepPartial === 'function' ? shape.deepPartial() : (shape as DeepPartialShape<TShape>);
}

/**
 * Calls `Shape._apply` or `Shape._applyAsync` depending on `Shape.isAsync`, and passes the result to `cb` after it
 * becomes available.
 */
export function applyShape<T>(
  shape: AnyShape,
  input: unknown,
  options: ParseOptions,
  nonce: number,
  cb: (result: Result) => T
): T | Promisify<T> {
  if (shape.isAsync) {
    return shape['_applyAsync'](input, options, nonce).then(cb) as Promisify<T>;
  }

  return cb(shape['_apply'](input, options, nonce));
}

/**
 * Prepends a key to a path of each issue.
 */
export function unshiftIssuesPath(issues: Issue[], key: unknown): void {
  for (let i = 0; i < issues.length; ++i) {
    const issue = issues[i];
    const { path } = issue;

    if (!isArray(path)) {
      issue.path = [key];
      continue;
    }

    if (path.length === 1) {
      // A new array is faster for a short path: an engine reserves the memory for 16 more elements when one is added
      issue.path = [key, path[0]];
      continue;
    }

    if (path.length === 2) {
      issue.path = [key, path[0], path[1]];
      continue;
    }

    // Faster than path.unshift(key)
    for (let j = path.length; j > 0; --j) {
      path[j] = path[j - 1];
    }

    path[0] = key;
  }
}

export function concatIssues(issues: Issue[] | null, otherIssues: Issue[]): Issue[] {
  if (issues === null) {
    return otherIssues;
  }

  // The loop is a separate function, so this one takes little of the inlining budget of V8
  return pushIssues(issues, otherIssues);
}

function pushIssues(issues: Issue[], otherIssues: Issue[]): Issue[] {
  // Read the length once, since both arguments may be the same array
  const { length } = otherIssues;

  // Avoid issues.push(...otherIssues) since it exceeds the call stack size if there are too many issues
  for (let i = 0; i < length; ++i) {
    issues.push(otherIssues[i]);
  }

  return issues;
}

/**
 * Returns options for shapes that are applied next: {@link ParseOptions.maxIssues the limit} is reduced by the number
 * of issues that were already raised.
 *
 * Callers check `options.maxIssues !== undefined` and then `issues.length >= options.maxIssues` before the call.
 * These checks are written in place on purpose: a helper call in a branch that never ran slows down valid inputs.
 *
 * @param options Options of the shape that raised issues.
 * @param childOptions Options returned by the previous call, or `options` if this is the first call.
 * @param issueCount The number of issues raised by the shape so far.
 */
export function reduceMaxIssues(options: ParseOptions, childOptions: ParseOptions, issueCount: number): ParseOptions {
  if (options.maxIssues === undefined) {
    // No limit to reduce
    return childOptions;
  }

  if (childOptions === options) {
    // Options are shared with the caller, so the shape updates its own copy. A literal with all options is faster
    // than a spread
    childOptions = { maxIssues: 0, context: options.context, messages: options.messages };
  }

  childOptions.maxIssues = options.maxIssues - issueCount;

  return childOptions;
}

/**
 * Clones an issue that was created by the userland code. Issue paths are updated during parsing, so an issue that is
 * reused by the userland code must stay intact.
 */
function cloneIssue(issue: Issue): Issue {
  return isArray(issue.path) ? { ...issue, path: issue.path.slice(0) } : { ...issue };
}

/**
 * Clones issues that were returned from a userland callback, or returns `null` if there are no issues.
 */
export function cloneIssues(issues: Issue[]): Issue[] | null {
  return issues.length === 0 ? null : issues.map(cloneIssue);
}

export function captureIssues(error: unknown): Issue[] {
  if (error instanceof ValidationError) {
    return error.issues.map(cloneIssue);
  }

  throw error;
}

/**
 * Copies operations from `baseShape` to `shape`.
 */
export function copyOperations<TShape extends Shape>(baseShape: Shape, shape: TShape): TShape {
  shape.operations = baseShape.operations;
  return shape;
}

/**
 * The operation that was added with `addOperation` or `addAsyncOperation` by a user. Its callback may return the same
 * issues each time, so they are cloned.
 */
export class CustomOperation implements Operation {
  readonly type: unknown;
  readonly param: unknown;
  readonly isAsync: boolean;
  readonly tolerance: OperationTolerance;
  readonly callback: OperationCallback;

  constructor(
    type: unknown,
    param: unknown,
    isAsync: boolean,
    tolerance: OperationTolerance,
    callback: OperationCallback
  ) {
    this.type = type;
    this.param = param;
    this.isAsync = isAsync;
    this.tolerance = tolerance;
    this.callback = callback;
  }
}

/**
 * The operation that raises an issue if the output doesn't conform the predicate.
 */
export class CheckOperation implements Operation {
  readonly type: string;
  readonly param: unknown;
  readonly callback: OperationCallback<Result>;

  /**
   * Returns `true` if the output is valid, so the operation can be skipped. Must not have side effects.
   */
  readonly predicate: (value: any) => boolean;

  readonly isAsync = false;
  readonly tolerance = 'auto';

  constructor(type: string, param: unknown, callback: OperationCallback<Result>, predicate: (value: any) => boolean) {
    this.type = type;
    this.param = param;
    this.callback = callback;
    this.predicate = predicate;
  }
}

/**
 * The operation that replaces the output with the value returned by the alteration callback.
 */
export class AlterOperation implements Operation {
  readonly type: unknown;
  readonly param: unknown;
  readonly tolerance: OperationTolerance;
  readonly callback: OperationCallback<Result>;

  /**
   * Returns the altered output.
   */
  readonly alterCallback: OperationCallback;

  readonly isAsync = false;

  constructor(
    type: unknown,
    param: unknown,
    tolerance: OperationTolerance,
    callback: OperationCallback<Result>,
    alterCallback: OperationCallback
  ) {
    this.type = type;
    this.param = param;
    this.tolerance = tolerance;
    this.callback = callback;
    this.alterCallback = alterCallback;
  }
}

/**
 * Returns the message that is rendered for the first issue and then reused.
 *
 * @param message The default issue message. Must depend only on the issue param.
 * @param isMutable `true` if the issue param can be changed later, so the message must be rendered for each issue.
 */
export function cacheMessage(message: Message, isMutable = false): Message {
  if (isMutable || typeof message !== 'function') {
    return message;
  }

  let cachedMessage: unknown;

  return (issue, options) => (cachedMessage ??= message(issue, options));
}

/**
 * Adds {@link CheckOperation} to the shape.
 *
 * @param shape The shape to which the operation is added.
 * @param code The type of the operation, and the code of the issue.
 * @param message The default issue message. Must depend only on the param.
 * @param param The param of the operation and the issue. Must not change later, since the default message is rendered once.
 * @param issueOptions The issue options or the issue message.
 * @param predicate Returns `true` if the output is valid. Must not have side effects.
 */
export function addCheckOperation<TShape extends Shape>(
  shape: TShape,
  code: string,
  message: Message,
  param: unknown,
  issueOptions: IssueOptions | Message | undefined,
  predicate: (value: InferOutput<TShape>) => boolean
): TShape {
  const cachedMessage = cacheMessage(message);

  const callback: OperationCallback<Result> = (value, param, options) =>
    predicate(value) ? null : [createIssue(code, value, cachedMessage, param, options, issueOptions)];

  return shape['_addOperation'](new CheckOperation(code, param, callback, predicate));
}

/**
 * Composes operations into a callback that applies them sequentially.
 */
export function composeOperations(operations: readonly Operation[]): ApplyOperations {
  return operations.reduceRight<ApplyOperations>(
    (next, operation) =>
      operation.isAsync ? composeAsyncOperation(operation, next) : composeOperation(operation, next),
    completeOperations
  );
}

/**
 * Called after all operations were applied.
 */
function completeOperations(
  input: unknown,
  output: unknown,
  _options: ParseOptions,
  issues: Issue[] | null
): Result | Promise<Result> {
  if (issues !== null) {
    return issues;
  }

  return isEqual(input, output) ? null : ok(output);
}

function composeOperation(operation: Operation, next: ApplyOperations): ApplyOperations {
  const { callback, param, tolerance } = operation;

  const isCustom = operation instanceof CustomOperation;

  return (input, output, options, issues) => {
    if (issues !== null) {
      if (tolerance === 'abort') {
        return issues;
      }
      if (tolerance === 'skip') {
        return next(input, output, options, issues);
      }
    }

    let result;

    try {
      result = callback(output, param, options) as Result;

      if (isCustom && result !== null && isArray(result)) {
        result = cloneIssues(result);
      }
    } catch (error) {
      result = captureIssues(error);
    }

    if (result === null) {
      return next(input, output, options, issues);
    }
    if (!isArray(result)) {
      return next(input, result.value, options, issues);
    }

    issues = concatIssues(issues, result);

    if (tolerance === 'abort' || (options.maxIssues !== undefined && issues.length >= options.maxIssues)) {
      return issues;
    }

    return next(input, output, options, issues);
  };
}

function composeAsyncOperation(operation: Operation, next: ApplyOperations): ApplyOperations {
  const { callback, param, tolerance } = operation;

  const isCustom = operation instanceof CustomOperation;

  return async (input, output, options, issues) => {
    if (issues !== null) {
      if (tolerance === 'abort') {
        return issues;
      }
      if (tolerance === 'skip') {
        return next(input, output, options, issues);
      }
    }

    let result;

    try {
      result = await callback(output, param, options);

      if (isCustom && result !== null && isArray(result)) {
        result = cloneIssues(result);
      }
    } catch (error) {
      result = captureIssues(error);
    }

    if (result === null) {
      return next(input, output, options, issues);
    }
    if (!isArray(result)) {
      return next(input, result.value, options, issues);
    }

    issues = concatIssues(issues, result);

    if (tolerance === 'abort' || (options.maxIssues !== undefined && issues.length >= options.maxIssues)) {
      return issues;
    }

    return next(input, output, options, issues);
  };
}

/**
 * Converts the value returned from a check callback to a result of an operation.
 */
export function adaptCheckResult(result: CheckResult): Result {
  if (!isObjectLike(result)) {
    return null;
  }
  if (isArray(result)) {
    return cloneIssues(result);
  }
  return [cloneIssue(result)];
}

export function throwSyncUnsupported(): never {
  throw new Error(ERROR_SYNC_UNSUPPORTED);
}
