import { CODE_TYPE_NEVER, MESSAGE_TYPE_NEVER } from '../constants.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { Shape } from './Shape.ts';

const neverInputs: readonly unknown[] = Object.freeze([]);

/**
 * The shape that doesn't match any input.
 *
 * @group Shapes
 */
export class NeverShape extends Shape<never> {
  /**
   * The issue options or the issue message.
   */
  protected _issueOptions;

  /**
   * Creates a new {@link NeverShape} instance.
   *
   * @param options The issue options or the issue message.
   */
  constructor(options?: IssueOptions | Message) {
    super();

    this._issueOptions = options;
  }

  protected _getInputs(): readonly unknown[] {
    return neverInputs;
  }

  protected _apply(input: unknown, options: ParseOptions, _nonce: number): Result<never> {
    return [createIssue(CODE_TYPE_NEVER, input, MESSAGE_TYPE_NEVER, undefined, options, this._issueOptions)];
  }
}
