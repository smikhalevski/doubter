import { expectTypeOf, test } from 'vitest';
import type { Shape } from '../../main/index.ts';
import { SymbolShape } from '../../main/index.ts';

test('SymbolShape', () => {
  expectTypeOf(new SymbolShape()['$inferInput']).toEqualTypeOf<symbol>();

  expectTypeOf(new SymbolShape()['$inferOutput']).toEqualTypeOf<symbol>();

  expectTypeOf(new SymbolShape()).toExtend<Shape<symbol>>();
});
