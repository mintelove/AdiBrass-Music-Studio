import { env } from '../config/env.js';
import { connectDatabase } from '../config/database.js';
import { AppError } from '../utils/AppError.js';
import { logger } from '../utils/logger.js';

const TRANSIENT_MONGO_ERROR_NAMES = new Set([
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoServerSelectionError',
  'MongoNotConnectedError',
  'MongoTopologyClosedError',
  'MongooseServerSelectionError',
]);

export function notFoundHandler(req, _res, next) {
  next(new AppError(`Endpoint not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.isOperational ? err.message : 'An unexpected server error occurred.';
  let details = err.isOperational && err.details ? err.details : undefined;

  if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    message = Object.values(err.errors)[0]?.message || 'Validation failed.';
  } else if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_VALUE';
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    message = `An account with that ${field} already exists.`;
  } else if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = 'Invalid identifier format.';
  } else if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    code = 'INVALID_JSON';
    message = 'Malformed JSON request body.';
  } else if (TRANSIENT_MONGO_ERROR_NAMES.has(err.name)) {
    statusCode = 503;
    code = 'DATABASE_UNAVAILABLE';
    message = 'Database connection was briefly interrupted. Reconnecting automatically — please try again.';
    // Kick off non-blocking recovery reconnect
    void connectDatabase({ scheduleOnFailure: true });
  }

  if (statusCode >= 500) {
    logger.error(`${req.method} ${req.originalUrl} -> ${statusCode}`, {
      code,
      reason: err.message,
      ...(env.isProduction ? {} : { stack: err.stack }),
    });
  }

  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  });
}
