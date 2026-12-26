import { expectTypeOf, test } from 'vitest';
import * as d from '../../main/index.ts';

test('expected types', () => {
  expectTypeOf(d.never()['$inferOutput']).toEqualTypeOf<never>();
});
