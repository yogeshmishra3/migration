export class AppError extends Error {
  constructor(message, status = 400, code = 'app_error', details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') { super(message, 401, 'unauthorized'); }
}

export class ForbiddenError extends AppError {
  constructor(message = 'Forbidden') { super(message, 403, 'forbidden'); }
}

export class NotFoundError extends AppError {
  constructor(message = 'Not found') { super(message, 404, 'not_found'); }
}

export class ValidationError extends AppError {
  constructor(details, message = 'Validation failed') {
    super(message, 422, 'validation_error', details);
  }
}
