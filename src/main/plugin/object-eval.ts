/**
 * The plugin that enables runtime optimization of {@link core!ObjectShape ObjectShape}. Object shapes would dynamically
 * compile code fragments to increase runtime performance.
 *
 * ```ts
 * import * as d from 'doubter/core';
 * import 'doubter/plugin/object-eval';
 *
 * d.object({ foo: d.string() }).strip();
 * ```
 *
 * @module plugin/object-eval
 */

import { cloneObject, defineReadonlyProperty, setProperty } from '../internal/objects.js';
import { concatIssues, unshiftIssuesPath } from '../internal/shapes.js';
import { ObjectShape } from '../shape/ObjectShape.js';

/**
 * The maximum number of keys in a compiled switch. It compares keys one by one, so a map lookup is faster if there are
 * more keys.
 */
const MAX_SWITCH_SIZE = 100;

const applyRestChecked = ObjectShape.prototype['_applyRestChecked'];

try {
  // Assert code evaluation support
  new Function('');

  Object.defineProperty(ObjectShape.prototype, '_applyRestUnchecked', {
    configurable: true,

    get() {
      return compileApplyRest(this, false);
    },
  });

  Object.defineProperty(ObjectShape.prototype, '_applyRestChecked', {
    configurable: true,

    get() {
      return compileApplyRest(this, true);
    },
  });
} catch {
  // Code evaluation isn't supported
}

/**
 * Compiles `_applyRestChecked` or `_applyRestUnchecked` method of the shape. Shapes that have an index signature or too
 * many keys use the original `_applyRestChecked` method.
 *
 * Keep getters above small and this function large: V8 inlines small functions into the code that calls them, and
 * compilation would use up the inlining budget of methods that are called during each parsing.
 */
function compileApplyRest(shape: ObjectShape<any, any>, isChecked: boolean) {
  const { keys, keysMode, restShape, valueShapes, operations } = shape;

  if (isChecked && (restShape !== null || keys.length > MAX_SWITCH_SIZE)) {
    return defineReadonlyProperty(shape, '_applyRestChecked', applyRestChecked);
  }

  let constSource = '';
  let bitmasksSource = '';
  let presentKeysSource = '';
  let absentKeysSource = '';

  for (let i = 0; i < keys.length; ++i) {
    const keySource = JSON.stringify(keys[i]);
    const applySource = `shape${i}._apply(input[${keySource}], options, nonce)`;

    let isAbsentSource = '';

    if (isChecked) {
      // Each bitmask tracks 32 keys that are present in the input
      const bitmaskSource = 'seenBitmask' + (i >> 5);
      const bitSource = 1 << i;

      if (i % 32 === 0) {
        bitmasksSource += `let ${bitmaskSource} = 0;`;
      }

      presentKeysSource += `
        case ${keySource}:
          ${bitmaskSource} |= ${bitSource};
          result = ${applySource};
          break;`;

      isAbsentSource = `(${bitmaskSource} & ${bitSource}) === 0 && `;
    }

    absentKeysSource += `
      if (${isAbsentSource}(result = ${applySource}) !== null) {
        ${createResultHandlerSource(shape, keySource, 'cloneObject(input)')}
      }`;

    // Shapes are constants, so an engine can inline their methods
    constSource += `const shape${i} = valueShapes[${i}];`;
  }

  let source = absentKeysSource;

  if (isChecked) {
    let cloneSource = 'cloneObject(input)';
    let unknownKeySource = `
      if (options.isEarlyReturn) {
        return [this._createExactIssue(input, [key], options)];
      }
      if (unknownKeys === null) {
        unknownKeys = [key];
      } else {
        unknownKeys.push(key);
      }`;

    if (keysMode === 'stripped') {
      constSource += createPickKeysSource(keys);
      cloneSource = 'pickKeys(input)';
      unknownKeySource = `
        if (input === output${operations.length === 0 ? ' && issues === null' : ''}) {
          output = pickKeys(input);
        }`;
    }

    source = `
      let unknownKeys = null;
      ${bitmasksSource}

      for (const key in input) {
        switch (key) {
          ${presentKeysSource}
          default:
            ${unknownKeySource}
            continue;
        }
        if (result !== null) {
          ${createResultHandlerSource(shape, 'key', cloneSource)}
        }
      }

      if (unknownKeys !== null) {
        issues = concatIssues(issues, [this._createExactIssue(input, unknownKeys, options)]);
      }
      ${absentKeysSource}`;
  }

  const factory = new Function(
    'valueShapes',
    'unshiftIssuesPath',
    'concatIssues',
    'cloneObject',
    'setProperty',
    // The function is in parentheses, so an engine compiles it right away instead of parsing it twice
    `'use strict';
    ${constSource}
    return (function (input, options, nonce) {
      let issues = null;
      let output = input;
      let result;
      ${source}
      return this._applyOperations(input, output, options, issues);
    });`
  );

  return defineReadonlyProperty(
    shape,
    isChecked ? '_applyRestChecked' : '_applyRestUnchecked',
    factory(valueShapes, unshiftIssuesPath, concatIssues, cloneObject, setProperty)
  );
}

/**
 * Returns the source code that handles a non-null result of a value shape.
 */
function createResultHandlerSource(shape: ObjectShape<any, any>, keySource: string, cloneSource: string): string {
  return `
    if (Array.isArray(result)) {
      unshiftIssuesPath(result, ${keySource});

      if (options.isEarlyReturn) {
        return result;
      }
      issues = concatIssues(issues, result);
    } else ${shape.operations.length === 0 ? 'if (issues === null)' : ''} {
      setProperty(input === output ? output = ${cloneSource} : output, ${keySource}, result.value);
    }`;
}

/**
 * Returns the source code of the `pickKeys` function that picks only given keys.
 */
function createPickKeysSource(keys: readonly string[]): string {
  let source = '';

  for (let i = 0; i < keys.length; ++i) {
    const keySource = JSON.stringify(keys[i]);
    const valueSource = `input[${keySource}]`;

    source += `
      if (${keySource} in input) {
        ${keys[i] === '__proto__' ? `setProperty(output, ${keySource}, ${valueSource})` : `output[${keySource}] = ${valueSource}`};
      }`;
  }

  return `
    const pickKeys = input => {
      const output = Object.create(Object.getPrototypeOf(input));
      ${source}
      return output;
    };`;
}
