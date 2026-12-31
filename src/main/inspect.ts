import { isArray, isValidDate } from './internal/lang.ts';

/**
 * Returns human-readable stringified value representation.
 *
 * @param value The value to stringify.
 * @param indent The number of indentation spaces inside code blocks.
 * @param wrapAt The number of characters in a single line after which a code is wrapped.
 */
export function inspect(value: any, indent = 2, wrapAt = 80): string {
  return inspectValue(value, null, '#', '', 0, indent, indent === 2 ? '  ' : ' '.repeat(indent), wrapAt);
}

function inspectValue(
  value: any,
  objectPathMap: Map<object, string> | null,
  parentPath: string,
  key: string | number,
  depth: number,
  indent: number,
  space: string,
  wrapAt: number
): string {
  try {
    const type = typeof value;

    if (type === 'string' || value instanceof String) {
      return JSON.stringify(value);
    }

    if (
      value === null ||
      value === undefined ||
      type === 'number' ||
      type === 'boolean' ||
      value instanceof Number ||
      value instanceof Boolean ||
      value instanceof RegExp
    ) {
      return String(value);
    }

    if (value instanceof Date) {
      return isValidDate(value) ? value.toISOString() : String(value);
    }
    if (type === 'symbol' || value instanceof Symbol) {
      return value.toString();
    }
    if (type === 'bigint' || value instanceof BigInt) {
      return value + 'n';
    }
    if (type === 'function') {
      return 'ƒ ' + value.name + '()';
    }

    // Primitives don't need the map, so it is allocated only for objects
    objectPathMap ||= new Map();

    const path = objectPathMap.get(value);

    if (path !== undefined) {
      return path;
    }

    parentPath += key;

    objectPathMap.set(value, parentPath);

    parentPath += '/';

    let length = depth * indent;
    let opening = '[';
    let closing = ']';
    let padding = '';

    const chunks = [];

    if (!isArray(value)) {
      const constructorName = getConstructorName(value);

      if (constructorName === '') {
        length += 2;
        opening = '{';
      } else {
        length += constructorName.length + 3;
        opening = constructorName + ' {';
      }

      closing = '}';
      padding = ' ';

      if (value instanceof Map || value instanceof Set) {
        value = Array.from(value);
      }
    }

    if (isArray(value)) {
      for (let i = 0; i < value.length; ++i) {
        const chunk = inspectValue(value[i], objectPathMap, parentPath, i, depth + 1, indent, space, wrapAt);

        chunks.push(chunk);
        length += chunk.length + 2;
      }
    } else {
      for (const key in value) {
        const keyChunk = isUnquotedKey(key) ? key : JSON.stringify(key);
        const chunk =
          keyChunk +
          ': ' +
          inspectValue(value[key], objectPathMap, parentPath, keyChunk, depth + 1, indent, space, wrapAt);

        chunks.push(chunk);
        length += chunk.length + 2;
      }

      padding = chunks.length === 0 ? '' : ' ';
    }

    if (length > wrapAt) {
      return opening + '\n' + chunks.join(',\n').replace(/^/gm, space) + '\n' + closing;
    }

    return opening + padding + chunks.join(', ') + padding + closing;
  } catch {
    // A getter has thrown an error, or the value has the prototype of a built-in object, but it isn't one
    return '[Exception]';
  }
}

function getConstructorName(obj: object): string {
  const prototype = Object.getPrototypeOf(obj);

  if (prototype === null || typeof prototype.constructor !== 'function' || prototype.constructor === Object) {
    return '';
  }

  return prototype.constructor.name;
}

/**
 * Returns `true` if key doesn't require quotes.
 */
export function isUnquotedKey(key: string): boolean {
  const keyLength = key.length;

  if (keyLength === 0) {
    return false;
  }

  let charCode = key.charCodeAt(0);
  let i = 1;

  if (
    charCode === 36 /*$*/ ||
    charCode === 95 /*_*/ ||
    (charCode >= 65 /*A*/ && charCode <= 90) /*Z*/ ||
    (charCode >= 97 /*a*/ && charCode <= 122) /*z*/
  ) {
    // Identifier
    while (
      i < keyLength &&
      ((charCode = key.charCodeAt(i)) === 36 /*$*/ ||
        charCode === 95 /*_*/ ||
        (charCode >= 48 /*0*/ && charCode <= 57) /*9*/ ||
        (charCode >= 65 /*A*/ && charCode <= 90) /*Z*/ ||
        (charCode >= 97 /*a*/ && charCode <= 122)) /*z*/
    ) {
      ++i;
    }

    return i === keyLength;
  }

  if (charCode >= 49 /*1*/ && charCode <= 57 /*9*/) {
    // Index
    while (i < keyLength && (charCode = key.charCodeAt(i)) >= 48 /*0*/ && charCode <= 57 /*9*/) {
      ++i;
    }

    return i === keyLength;
  }

  // Zero index has no other digits
  return charCode === 48 /*0*/ && keyLength === 1;
}
