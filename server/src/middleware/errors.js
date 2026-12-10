export class ApiError extends Error {
  constructor(status, code, message, fields) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function notFound(req, res, next) {
  next(new ApiError(404, 'NOT_FOUND', 'Endpoint not found.'));
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.code === 11000 && error.keyPattern?.email) {
    error = new ApiError(409, 'EMAIL_EXISTS', 'That email is already registered.');
  } else if (error.type === 'entity.parse.failed') {
    error = new ApiError(400, 'INVALID_JSON', 'Request body must be valid JSON.');
  } else if (error.type === 'entity.too.large') {
    error = new ApiError(413, 'BODY_TOO_LARGE', 'Request body is too large.');
  }
  if (!(error instanceof ApiError)) {
    console.error('Unhandled API error:', error.name);
    error = new ApiError(500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
  }
  res.status(error.status).json({
    error: { code: error.code, message: error.message, fields: error.fields },
  });
}
