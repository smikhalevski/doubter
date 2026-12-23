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
 * Shallow-clones a dictionary-like object.
 */
export function cloneObject(dict: Record<string, any>): Record<string, any> {
  const prototype = Object.getPrototypeOf(dict);

  if (prototype === Object.prototype) {
    return { ...dict };
  }

  const obj = Object.create(prototype);

  for (const key in dict) {
    setProperty(obj, key, dict[key]);
  }
  return obj;
}

/**
 * Shallow-clones a dictionary-like object picking only a given set of keys.
 */
export function pickKeys(dict: Record<string, any>, keys: readonly string[]): Record<string, any> {
  const obj = Object.create(Object.getPrototypeOf(dict));

  for (let i = 0; i < keys.length; ++i) {
    const key = keys[i];

    if (key in dict) {
      setProperty(obj, key, dict[key]);
    }
  }
  return obj;
}

/**
 * Shallow-clones a dictionary-like object picking only the first `count` number of keys.
 */
export function cloneRecord(dict: Record<string, any>, count: number): Record<string, any> {
  const obj = Object.create(Object.getPrototypeOf(dict));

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
