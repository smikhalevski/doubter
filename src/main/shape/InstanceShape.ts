import { CODE_TYPE_INSTANCE_OF, MESSAGE_TYPE_INSTANCE_OF } from '../constants.ts';
import {
  arrayInputs,
  dateInputs,
  functionInputs,
  mapInputs,
  objectInputs,
  promiseInputs,
  setInputs,
} from '../internal/inputs.ts';
import { isEqualOrSubclass } from '../internal/lang.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { Shape } from './Shape.ts';

/**
 * The shape of the class instance.
 *
 * @template TCtor The class constructor.
 * @group Shapes
 */
export class InstanceShape<out TCtor extends abstract new (...args: any) => any> extends Shape<InstanceType<TCtor>> {
  readonly ctor: TCtor;

  /**
   * The issue options or the issue message.
   */
  protected _options;

  /**
   * Creates a new {@link InstanceShape} instance.
   *
   * @param ctor The class constructor.
   * @param options The issue options or the issue message.
   * @template TCtor The class constructor.
   */
  constructor(ctor: TCtor, options?: IssueOptions | Message) {
    super();

    this.ctor = ctor;

    this._options = options;
  }

  protected _getInputs(): readonly unknown[] {
    const { ctor } = this;

    if (isEqualOrSubclass(ctor, Function)) {
      return functionInputs;
    }
    if (isEqualOrSubclass(ctor, Promise)) {
      return promiseInputs;
    }
    if (isEqualOrSubclass(ctor, Array)) {
      return arrayInputs;
    }
    if (isEqualOrSubclass(ctor, Date)) {
      return dateInputs;
    }
    if (isEqualOrSubclass(ctor, Set)) {
      return setInputs;
    }
    if (isEqualOrSubclass(ctor, Map)) {
      return mapInputs;
    }
    return objectInputs;
  }

  protected _apply(input: unknown, options: ParseOptions, _nonce: number): Result<InstanceType<TCtor>> {
    if (!(input instanceof this.ctor)) {
      return [createIssue(CODE_TYPE_INSTANCE_OF, input, MESSAGE_TYPE_INSTANCE_OF, this.ctor, options, this._options)];
    }

    return this._applyOperations(input, input, options, null) as Result;
  }
}
