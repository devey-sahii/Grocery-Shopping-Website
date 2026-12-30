/**
 * Custom application error class for expected operational errors
 * (e.g., 400 Bad Request, 404 Not Found, 401 Unauthorized).
 */
class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Catch-all middleware for requests that do not match any route.
 */
function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Centralised error-handling middleware.
 * Never exposes stack traces or internal details in production.
 */
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const isProduction = process.env.NODE_ENV === 'production';

  const message =
    statusCode >= 500 && isProduction
      ? 'Internal server error'
      : err.message || 'Something went wrong';

  const payload = {
    success: false,
    message,
  };

  if (!isProduction && err.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}

module.exports = {
  AppError,
  notFoundHandler,
  errorHandler,
};
