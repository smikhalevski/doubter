/**
 * The plugin that enables runtime optimization of {@link core!ObjectShape ObjectShape}. Object shapes would dynamically
 * compile code fragments to increase runtime performance.
 *
 * ```ts
 * import * as d from 'doubter/core';
 * import 'doubter/plugin/object-eval';
 *
 * d.object({ foo: d.string() }).plain();
 * ```
 *
 * @module plugin/object-eval
 */

import { cloneObject, defineReadonlyProperty, setProperty } from '../internal/objects.js';
import { concatIssues, unshiftIssuesPath } from '../internal/shapes.js';
import { ObjectShape } from '../shape/ObjectShape.js';

try {
  // Assert code evaluation support
  new Function('');

  Object.defineProperty(ObjectShape.prototype, '_applyRestUnchecked', {
    configurable: true,

    get() {
      return defineReadonlyProperty(this, '_applyRestUnchecked', compileApplyRestUnchecked(this));
    },
  });
} catch {
  // Code evaluation isn't supported
}

function compileApplyRestUnchecked(shape: ObjectShape<any, any>) {
  const { keys, valueShapes, operations } = shape;

  let shapesSource = '';
  let source = '';

  for (let i = 0; i < keys.length; ++i) {
    const keySource = JSON.stringify(keys[i]);

    // Shapes are constants, so an engine can inline their methods
    shapesSource += 'const shape' + i + ' = valueShapes[' + i + '];';

    source +=
      'if ((result = shape' +
      i +
      '._apply(input[' +
      keySource +
      '], options, nonce)) !== null)' +
      'if (Array.isArray(result)) {' +
      'unshiftIssuesPath(result, ' +
      keySource +
      ');' +
      'if (options.isEarlyReturn) return result;' +
      'issues = concatIssues(issues, result);' +
      '} else ' +
      (operations.length === 0 ? 'if (issues === null) ' : '') +
      'setProperty(input === output ? output = cloneObject(input) : output, ' +
      keySource +
      ', result.value);';
  }

  const factory = new Function(
    'valueShapes',
    'unshiftIssuesPath',
    'concatIssues',
    'cloneObject',
    'setProperty',
    shapesSource +
      'return function (input, options, nonce) {' +
      'let issues = null, output = input, result;' +
      source +
      'return this._applyOperations(input, output, options, issues);' +
      '}'
  );

  return factory(valueShapes, unshiftIssuesPath, concatIssues, cloneObject, setProperty);
}
