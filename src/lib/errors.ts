/**
 * Base class for errors that services throw on purpose. Server actions catch these and turn them
 * into user-facing messages; anything else is treated as unexpected and logged.
 */
export class DomainError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** Input broke a format or business rule. Its message is safe to show to the user. */
export class ValidationError extends DomainError {}
