import { SymbolShape } from '../shape/SymbolShape.ts';
import type { IssueOptions, Message } from '../types.ts';

const defaultShape = new SymbolShape();

/**
 * Creates the symbol shape.
 *
 * @param options The issue options or the issue message.
 * @group DSL
 */
export function symbol(options?: IssueOptions | Message): SymbolShape {
  return options === undefined ? defaultShape : new SymbolShape(options);
}
