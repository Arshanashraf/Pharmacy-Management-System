class AppError extends Error {
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

function mapPostgresError(err) {
  switch (err.code) {
    case '23505': // unique_violation
      return new AppError(
        `A record with that value already exists (${err.constraint || 'unique constraint'}).`,
        409
      );
    case '23503': // foreign_key_violation
      return new AppError(
        'Cannot complete this action because the record is linked to existing historical data.',
        409
      );
    case '23514': // check_violation
      return new AppError(
        `Validation failed database constraint (${err.constraint || 'check constraint'}).`,
        400
      );
    case '22P02': // invalid_text_representation
      return new AppError('Invalid identifier or input format.', 400);
    case '40P01': // deadlock_detected
      return new AppError('Concurrent update conflict detected. Please retry the transaction.', 409);
    default:
      return null;
  }
}

function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const mapped = mapPostgresError(err);
  const effective = mapped || err;

  const statusCode = effective.statusCode || 500;
  const payload = {
    success: false,
    message: effective.isOperational
      ? effective.message
      : 'An unexpected server error occurred.',
  };

  if (effective.details) {
    payload.details = effective.details;
  }

  if (process.env.NODE_ENV !== 'production' && statusCode === 500) {
    payload.debug = err.message;
  }

  if (statusCode >= 500) {
    console.error('[ERROR]', req.method, req.originalUrl, err);
  }

  res.status(statusCode).json(payload);
}

module.exports = {
  AppError,
  asyncHandler,
  notFoundHandler,
  errorHandler,
};
