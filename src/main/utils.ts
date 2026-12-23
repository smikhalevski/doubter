/**
 * The module with the utility functions that can be used for plugin development.
 *
 * ```ts
 * import { createIssue } from 'doubter/utils';
 * ```
 *
 * @module utils
 */

import type { Issue, IssueOptions, Message, ParseOptions } from './core.js';
import { isObjectLike } from './internal/lang.js';

export { inspect } from './inspect.js';

export function toIssueOptions<T extends IssueOptions>(options: T | Message | undefined): Partial<T> {
  return isObjectLike<T>(options) ? options : ({ message: options } as T);
}

/**
 * Creates a new issue.
 *
 * @param code The issue code.
 * @param input The input value that caused an issue.
 * @param defaultMessage The default message that is used if there's no {@link IssueOptions.message}
 * @param param The issue param that is also passed to the message callback.
 * @param parseOptions The options passed to the {@link core!Shape._apply Shape._apply} or
 * {@link core!Shape._applyAsync Shape._applyAsync}
 * @param issueOptions The issue options or `undefined` if there's no specific issue options.
 */
export function createIssue(
  code: any,
  input: unknown,
  defaultMessage: Message,
  param: unknown,
  parseOptions: ParseOptions,
  issueOptions: IssueOptions | Message | undefined
): Issue {
  const issue: Issue = { code, path: undefined, input, message: undefined, param, meta: undefined };

  let message: any = issueOptions;

  if (isObjectLike<IssueOptions>(issueOptions)) {
    message = issueOptions.message;
    issue.meta = issueOptions.meta;
  }
  if (message === undefined) {
    message = parseOptions?.messages?.[code];
  }
  if (message === undefined) {
    message = defaultMessage;
  }
  if (typeof message === 'function') {
    message = message(issue, parseOptions);
  }
  // The message callback may have already updated the issue message
  if (message !== undefined) {
    issue.message = message;
  }
  return issue;
}
