/**
 * The plugin that enhances {@link core!ObjectShape ObjectShape} and {@link core!RecordShape RecordShape} with
 * additional methods.
 *
 * ```ts
 * import * as d from 'doubter/core';
 * import 'doubter/plugin/object-essentials';
 *
 * d.object({ foo: d.string() }).plain();
 *
 * d.record(d.string()).plain();
 * ```
 *
 * @module plugin/object-essentials
 */

import {
  CODE_OBJECT_ALL_KEYS,
  CODE_OBJECT_MAX_KEY_COUNT,
  CODE_OBJECT_MIN_KEY_COUNT,
  CODE_OBJECT_NOT_ALL_KEYS,
  CODE_OBJECT_OR_KEYS,
  CODE_OBJECT_OXOR_KEYS,
  CODE_OBJECT_PLAIN,
  CODE_OBJECT_XOR_KEYS,
  MESSAGE_OBJECT_ALL_KEYS,
  MESSAGE_OBJECT_MAX_KEY_COUNT,
  MESSAGE_OBJECT_MIN_KEY_COUNT,
  MESSAGE_OBJECT_NOT_ALL_KEYS,
  MESSAGE_OBJECT_OR_KEYS,
  MESSAGE_OBJECT_OXOR_KEYS,
  MESSAGE_OBJECT_PLAIN,
  MESSAGE_OBJECT_XOR_KEYS,
} from '../constants.ts';
import { isPlainObject } from '../internal/lang.ts';
import { addCheckOperation } from '../internal/shapes.ts';
import { ObjectShape } from '../shape/ObjectShape.ts';
import { RecordShape } from '../shape/RecordShape.ts';
import type { AnyShape, InferOutput } from '../shape/Shape.ts';
import type { IssueOptions, Message } from '../types.ts';

declare module '../core.ts' {
  export interface ObjectShape<TPropShapes extends Record<string, AnyShape>, TRestShape extends AnyShape | null> {
    /**
     * Constrains an object to have a `null` or {@link Object} prototype.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    plain(options?: IssueOptions | Message): this;

    /**
     * Constrains the minimum number of keys that an {@link Object} must have.
     *
     * @param count The minimum number of keys.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    minKeyCount(count: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the maximum number of keys that an {@link Object} must have.
     *
     * @param count The maximum number of keys.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    maxKeyCount(count: number, options?: IssueOptions | Message): this;

    /**
     * Constrains the {@link Object} to contain at least one key.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    nonEmpty(options?: IssueOptions | Message): this;

    /**
     * Defines an all-or-nothing relationship between keys where if one of the keys is present, all of them are
     * required as well.
     *
     * @param keys The keys of which, if one present, all are required.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    allKeys(keys: ReadonlyArray<keyof TPropShapes>, options?: IssueOptions | Message): this;

    /**
     * Defines a relationship between keys where not all peers can be present at the same time.
     *
     * @param keys The keys of which, if one present, the others may not all be present.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    notAllKeys(keys: ReadonlyArray<keyof TPropShapes>, options?: IssueOptions | Message): this;

    /**
     * Defines a relationship between keys where at least one of the keys is required (and more than one is allowed).
     *
     * @param keys The keys of which at least one must appear.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    orKeys(keys: ReadonlyArray<keyof TPropShapes>, options?: IssueOptions | Message): this;

    /**
     * Defines an exclusive relationship between a set of keys where one of them is required but not at the same time.
     *
     * @param keys The exclusive keys that must not appear together but where one of them is required.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    xorKeys(keys: ReadonlyArray<keyof TPropShapes>, options?: IssueOptions | Message): this;

    /**
     * Defines an exclusive relationship between a set of keys where only one is allowed but none are required.
     *
     * @param keys The exclusive keys that must not appear together but where none are required.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    oxorKeys(keys: ReadonlyArray<keyof TPropShapes>, options?: IssueOptions | Message): this;
  }

  export interface RecordShape<TKeyShape extends Shape<string, PropertyKey>, TValueShape extends AnyShape> {
    /**
     * Constrains a record to have a `null` or {@link Object} prototype.
     *
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    plain(options?: IssueOptions | Message): this;

    /**
     * Defines an all-or-nothing relationship between keys where if one of the keys is present, all of them are
     * required as well.
     *
     * @param keys The keys of which, if one present, all are required.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    allKeys(keys: readonly InferOutput<TKeyShape>[], options?: IssueOptions | Message): this;

    /**
     * Defines a relationship between keys where not all peers can be present at the same time.
     *
     * @param keys The keys of which, if one present, the others may not all be present.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    notAllKeys(keys: readonly InferOutput<TKeyShape>[], options?: IssueOptions | Message): this;

    /**
     * Defines a relationship between keys where at least one of the keys is required (and more than one is allowed).
     *
     * @param keys The keys of which at least one must appear.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    orKeys(keys: readonly InferOutput<TKeyShape>[], options?: IssueOptions | Message): this;

    /**
     * Defines an exclusive relationship between a set of keys where one of them is required but not at the same time.
     *
     * @param keys The exclusive keys that must not appear together but where one of them is required.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    xorKeys(keys: readonly InferOutput<TKeyShape>[], options?: IssueOptions | Message): this;

    /**
     * Defines an exclusive relationship between a set of keys where only one is allowed but none are required.
     *
     * @param keys The exclusive keys that must not appear together but where none are required.
     * @param options The issue options or the issue message.
     * @returns The clone of the shape.
     * @group Plugin Methods
     * @plugin {@link plugin/object-essentials! plugin/object-essentials}
     */
    oxorKeys(keys: readonly InferOutput<TKeyShape>[], options?: IssueOptions | Message): this;
  }
}

ObjectShape.prototype.plain = RecordShape.prototype.plain = function (issueOptions): any {
  return addCheckOperation(this, CODE_OBJECT_PLAIN, MESSAGE_OBJECT_PLAIN, undefined, issueOptions, isPlainObject);
};

ObjectShape.prototype.minKeyCount = function (param, issueOptions) {
  return addCheckOperation(
    this,
    CODE_OBJECT_MIN_KEY_COUNT,
    MESSAGE_OBJECT_MIN_KEY_COUNT,
    param,
    issueOptions,
    value => Object.keys(value).length >= param
  );
};

ObjectShape.prototype.maxKeyCount = function (param, issueOptions) {
  return addCheckOperation(
    this,
    CODE_OBJECT_MAX_KEY_COUNT,
    MESSAGE_OBJECT_MAX_KEY_COUNT,
    param,
    issueOptions,
    value => Object.keys(value).length <= param
  );
};

ObjectShape.prototype.nonEmpty = function (issueOptions) {
  return this.minKeyCount(1, issueOptions);
};

ObjectShape.prototype.allKeys = RecordShape.prototype.allKeys = function (keys, issueOptions): any {
  const paramKeys = keys.slice(0);

  return addCheckOperation(this, CODE_OBJECT_ALL_KEYS, MESSAGE_OBJECT_ALL_KEYS, paramKeys, issueOptions, value => {
    const keyCount = getDefinedKeyCount(value, paramKeys, paramKeys.length);

    return keyCount === 0 || keyCount === paramKeys.length;
  });
};

ObjectShape.prototype.notAllKeys = RecordShape.prototype.notAllKeys = function (keys, issueOptions): any {
  const paramKeys = keys.slice(0);

  return addCheckOperation(
    this,
    CODE_OBJECT_NOT_ALL_KEYS,
    MESSAGE_OBJECT_NOT_ALL_KEYS,
    paramKeys,
    issueOptions,
    value => getDefinedKeyCount(value, paramKeys, paramKeys.length) !== paramKeys.length
  );
};

ObjectShape.prototype.orKeys = RecordShape.prototype.orKeys = function (keys, issueOptions): any {
  const paramKeys = keys.slice(0);

  return addCheckOperation(
    this,
    CODE_OBJECT_OR_KEYS,
    MESSAGE_OBJECT_OR_KEYS,
    paramKeys,
    issueOptions,
    value => getDefinedKeyCount(value, paramKeys, 1) !== 0
  );
};

ObjectShape.prototype.xorKeys = RecordShape.prototype.xorKeys = function (keys, issueOptions): any {
  const paramKeys = keys.slice(0);

  return addCheckOperation(
    this,
    CODE_OBJECT_XOR_KEYS,
    MESSAGE_OBJECT_XOR_KEYS,
    paramKeys,
    issueOptions,
    value => getDefinedKeyCount(value, paramKeys, 2) === 1
  );
};

ObjectShape.prototype.oxorKeys = RecordShape.prototype.oxorKeys = function (keys, issueOptions): any {
  const paramKeys = keys.slice(0);

  return addCheckOperation(
    this,
    CODE_OBJECT_OXOR_KEYS,
    MESSAGE_OBJECT_OXOR_KEYS,
    paramKeys,
    issueOptions,
    value => getDefinedKeyCount(value, paramKeys, 2) <= 1
  );
};

/**
 * Returns the number of keys that have a defined value, keys aren't counted after `maxKeyCount` is reached.
 */
function getDefinedKeyCount(value: Record<string, any>, keys: readonly string[], maxKeyCount: number): number {
  let keyCount = 0;

  for (let i = 0; i < keys.length && keyCount < maxKeyCount; ++i) {
    if (value[keys[i]] !== undefined) {
      ++keyCount;
    }
  }

  return keyCount;
}
