// Typed errors for the Axarium module. Each carries the HTTP status the API
// should return so route handlers can map failures uniformly (see `http.ts`).
//
// Isolation failures are first-class: a reference to another company's entity
// is a 403 (the caller may not touch it), while a reference that resolves to
// nothing within the company is a 422 (the request is unprocessable). See the
// parent spec rule 9 (reject cross-company references).

export type AxErrorStatus = 400 | 401 | 403 | 404 | 409 | 422;

export class AxError extends Error {
  readonly status: AxErrorStatus;
  readonly code: string;

  constructor(status: AxErrorStatus, code: string, message: string) {
    super(message);
    this.name = "AxError";
    this.status = status;
    this.code = code;
  }
}

export class UnauthorizedError extends AxError {
  constructor(message = "Authentication required") {
    super(401, "unauthorized", message);
  }
}

/** Caller is authenticated but not a member of the company in the path, or is
 *  referencing an entity that belongs to a different company. */
export class ForbiddenError extends AxError {
  constructor(message = "Forbidden") {
    super(403, "forbidden", message);
  }
}

export class NotFoundError extends AxError {
  constructor(message = "Not found") {
    super(404, "not_found", message);
  }
}

export class ConflictError extends AxError {
  constructor(message = "Conflict") {
    super(409, "conflict", message);
  }
}

/** Input is well-formed JSON but semantically invalid (e.g. a referenced
 *  entity does not exist within the company, or a manager change would create
 *  a reporting-line cycle). */
export class ValidationError extends AxError {
  constructor(message = "Unprocessable entity") {
    super(422, "unprocessable_entity", message);
  }
}
