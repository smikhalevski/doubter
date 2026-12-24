export function defineReadonlyProperty<T>(obj: object, key: PropertyKey, value: T): T {
  Object.defineProperty(obj, key, { value, configurable: true });
  return value;
}

/**
 * Updates object property value, prevents prototype pollution.
 */
export function setProperty<T>(obj: any, key: PropertyKey, value: T): T {
  if (key === '__proto__') {
    Object.defineProperty(obj, key, { value, configurable: true, writable: true, enumerable: true });
  } else {
    obj[key] = value;
  }
  return value;
}

/**
 * Returns `true` if an object has an own property, even if `hasOwnProperty` method is overridden or absent.
 */
export const hasOwn =
  Object.hasOwn || ((obj: object, key: PropertyKey): boolean => Object.prototype.hasOwnProperty.call(obj, key));

/**
 * Sets the prototype of the source to the plain object.
 *
 * An object is updated while it is plain, otherwise an assignment may call a setter of the prototype, or fail if the
 * prototype has a read-only property with the same key.
 */
export function restorePrototype(source: Record<string, any>, obj: Record<string, any>): Record<string, any> {
  const prototype = Object.getPrototypeOf(source);

  return prototype === Object.prototype ? obj : Object.setPrototypeOf(obj, prototype);
}

/**
 * Does the same as {@link restorePrototype} for the clone of the source that was created with the spread syntax:
 * inherited enumerable properties of the source are added to the clone first.
 */
export function restoreClone(source: Record<string, any>, clone: Record<string, any>): Record<string, any> {
  const prototype = Object.getPrototypeOf(source);

  if (prototype === Object.prototype) {
    return clone;
  }
  for (const key in source) {
    if (!hasOwn(clone, key)) {
      setProperty(clone, key, source[key]);
    }
  }
  return Object.setPrototypeOf(clone, prototype);
}

/**
 * Returns the plain object that has only the first `count` number of the given keys, if they are present in the source.
 */
export function pickKeys(source: Record<string, any>, keys: readonly string[], count: number): Record<string, any> {
  const obj = {};

  for (let i = 0; i < count; ++i) {
    const key = keys[i];
    const value = source[key];

    if (value !== undefined || key in source) {
      setProperty(obj, key, value);
    }
  }
  return obj;
}

/**
 * Returns the plain object that has only the first `count` number of keys of a dictionary-like object.
 */
export function cloneRecord(dict: Record<string, any>, count: number): Record<string, any> {
  const obj = {};

  let index = 0;

  for (const key in dict) {
    if (index >= count) {
      break;
    }
    setProperty(obj, key, dict[key]);
    ++index;
  }
  return obj;
}
