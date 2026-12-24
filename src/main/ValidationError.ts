import { inspect } from './inspect.js';
import { Issue } from './types.js';

/**
 * An error thrown if parsing failed. Custom check callbacks, refinement predicates, converters, and fallback
 * functions can throw this error to notify that the operation has failed.
 *
 * @group Other
 */
export class ValidationError extends TypeError {
  /**
   * Creates a new {@link ValidationError} instance.
   *
   * @param issues The array of issues that caused the error.
   * @param message The error message. By default, the message is created from issues when it is read for the first
   * time.
   */
  constructor(
    /**
     * The array of issues that caused the error.
     */
    public issues: Issue[],
    message?: string
  ) {
    super(message);
  }
}

ValidationError.prototype.name = 'ValidationError';

// Issues refer to inputs that can be big, so the message isn't created unless it is read
Object.defineProperty(ValidationError.prototype, 'message', {
  configurable: true,

  get(this: ValidationError) {
    const message = inspect(this.issues);

    // A frozen error cannot store the message
    if (Object.isExtensible(this)) {
      this.message = message;
    }

    return message;
  },

  set(this: ValidationError, value: string) {
    Object.defineProperty(this, 'message', { value, configurable: true, writable: true });
  },
});
