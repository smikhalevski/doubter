import { expectTypeOf, test } from 'vitest';
import { SymbolShape, Shape } from '../../main/index.js';

test('SymbolShape', () => {
  expectTypeOf(new SymbolShape()['$inferInput']).toEqualTypeOf<symbol>();

  expectTypeOf(new SymbolShape()['$inferOutput']).toEqualTypeOf<symbol>();

  expectTypeOf(new SymbolShape()).toExtend<Shape<symbol>>();
});
