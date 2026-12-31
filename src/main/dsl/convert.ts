import type { Shape } from '../shape/Shape.ts';
import { ConvertShape } from '../shape/Shape.ts';
import type { ParseOptions } from '../types.ts';

/**
 * Creates the shape that synchronously converts the input value.
 *
 * @param cb The callback that converts the input value. Throw a {@link ValidationError} to notify that the conversion
 * cannot be successfully completed.
 * @template TValue The input value.
 * @template TConvertedValue The output value.
 * @group DSL
 */
export function convert<TValue = any, TConvertedValue = TValue>(
  /**
   * @param value The input value.
   * @param options Parsing options.
   */
  cb: (value: NoInfer<TValue>, options: ParseOptions) => TConvertedValue
): Shape<TValue, TConvertedValue> {
  return new ConvertShape(cb);
}

/**
 * Creates the shape that asynchronously converts the input value.
 *
 * @param cb The callback that converts the input value asynchronously. The returned promise can be rejected with a
 * {@link ValidationError} to notify that the conversion cannot be successfully completed.
 * @template TValue The input value.
 * @template TConvertedValue The output value.
 * @group DSL
 */
export function convertAsync<TValue = any, TConvertedValue = TValue>(
  /**
   * @param value The input value.
   * @param options Parsing options.
   */
  cb: (value: NoInfer<TValue>, options: ParseOptions) => PromiseLike<TConvertedValue>
): Shape<TValue, TConvertedValue> {
  return new ConvertShape(cb, true);
}
