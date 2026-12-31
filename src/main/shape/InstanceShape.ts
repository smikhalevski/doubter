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
import { Type } from '../Type.ts';
import type { IssueOptions, Message, ParseOptions, Result } from '../types.ts';
import { createIssue } from '../utils.ts';
import { Shape } from './Shape.ts';

/**
 * Types of values that are instances of {@link Object}.
 */
const allObjectInputs: readonly unknown[] = Object.freeze([
  Type.OBJECT,
  Type.ARRAY,
  Type.DATE,
  Type.FUNCTION,
  Type.MAP,
  Type.PROMISE,
  Type.SET,
]);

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
  protected _issueOptions;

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

    this._issueOptions = options;
  }

  protected _getInputs(): readonly unknown[] {
    const { ctor } = this;

    if (ctor.prototype === Object.prototype) {
      return allObjectInputs;
    }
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
      return [
        createIssue(CODE_TYPE_INSTANCE_OF, input, MESSAGE_TYPE_INSTANCE_OF, this.ctor, options, this._issueOptions),
      ];
    }

    return this._applyOperations(input, input, options, null) as Result;
  }
}
