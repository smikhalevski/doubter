const INPUT_COUNT = 16;

/**
 * Returns a function that returns the next of several equal inputs.
 *
 * V8 checks an input that never changes only once, during optimization, so a test with a constant input measures an
 * empty loop. For the same reason, callbacks of `measure` must return the result: unused results are optimized away.
 *
 * @param createInput Creates an input. Called several times, so inputs are different objects.
 */
export function createInputs(createInput) {
  // An array with mixed elements, so V8 doesn't know the type of an input in advance
  const inputs = [undefined];

  for (let i = 0; i < INPUT_COUNT; ++i) {
    inputs.push(createInput());
  }

  inputs.shift();

  // Cheaper to update than a variable
  const index = new Int32Array(1);

  return () => inputs[index[0]++ & (INPUT_COUNT - 1)];
}
