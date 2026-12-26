import * as myzod from 'myzod';
import { describe, measure, test } from 'toofast';
import * as zod from 'zod';
import * as doubter from '../../../lib/index.js';
import { createInputs } from './utils.js';

describe('and([object({ foo: string() }), object({ bar: number() })])', () => {
  const nextValue = createInputs(() => ({ foo: 'aaa', bar: 123 }));

  test('zod', () => {
    const type = zod.intersection(zod.object({ foo: zod.string() }).loose(), zod.object({ bar: zod.number() }).loose());

    measure(() => type.parse(nextValue()));
  });

  test('zod aot', () => {
    const type = zod.compile(
      zod.intersection(zod.object({ foo: zod.string() }).loose(), zod.object({ bar: zod.number() }).loose())
    );

    measure(() => type.parse(nextValue()));
  });

  test('myzod', () => {
    const type = myzod.intersection(
      myzod.object({ foo: myzod.string() }, { allowUnknown: true }),
      myzod.object({ bar: myzod.number() }, { allowUnknown: true })
    );

    measure(() => type.parse(nextValue()));
  });

  test('doubter', () => {
    const shape = doubter.and([doubter.object({ foo: doubter.string() }), doubter.object({ bar: doubter.number() })]);

    measure(() => shape.parse(nextValue()));
  });
});
