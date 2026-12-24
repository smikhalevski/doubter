import { describe, measure, test } from 'toofast';
import * as valita from '@badrap/valita';
import * as doubter from '../../../lib/index.js';
import { createInputs } from './utils.js';

describe('any().check(isNaN)', () => {
  const nextValue = createInputs(() => NaN);

  test('valita', () => {
    const type = valita.unknown().assert(isNaN);

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.any().check(v => (isNaN(v) ? null : []));

    measure(() => shape.parse(nextValue()));
  });
});

describe('any().refine(isNaN)', () => {
  const nextValue = createInputs(() => NaN);

  test('valita', () => {
    const type = valita.unknown().assert(isNaN);

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.any().refine(isNaN);

    measure(() => shape.parse(nextValue()));
  });
});
