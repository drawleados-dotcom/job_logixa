export class AppError extends Error {
  constructor(message: string, public status = 400, public code = "BAD_REQUEST") {
    super(message);
    this.name = "AppError";
  }
}
export class UnauthorizedError extends AppError {
  constructor(message = "You must be signed in") { super(message, 401, "UNAUTHORIZED"); }
}
export class ForbiddenError extends AppError {
  constructor(message = "You do not have permission to perform this action") { super(message, 403, "FORBIDDEN"); }
}
export class NotFoundError extends AppError {
  constructor(what = "Resource") { super(`${what} not found`, 404, "NOT_FOUND"); }
}
export class ConflictError extends AppError {
  constructor(message: string) { super(message, 409, "CONFLICT"); }
}
export class RateLimitError extends AppError {
  constructor() { super("Too many attempts. Please wait a minute and try again.", 429, "RATE_LIMITED"); }
}

export function assert(cond: unknown, err: AppError): asserts cond {
  if (!cond) throw err;
}
