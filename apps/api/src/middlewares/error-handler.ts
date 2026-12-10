import type { ErrorRequestHandler } from 'express';
import { ApiError } from '../errors/api-error.js';
import type { ApiResponse } from '../types/response.js';

function classify(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  if (error && typeof error === 'object' && 'type' in error) {
    switch (error.type) {
      case 'entity.too.large':
        return new ApiError(413, 'PAYLOAD_TOO_LARGE', 'El cuerpo excede el límite de 16 KiB.');
      case 'entity.parse.failed':
      case 'request.size.invalid':
        return new ApiError(400, 'INVALID_BODY', 'El cuerpo JSON es inválido.');
      case 'charset.unsupported':
      case 'encoding.unsupported':
        return new ApiError(415, 'UNSUPPORTED_ENCODING', 'Codificación no admitida.');
    }
  }
  return new ApiError(500, 'INTERNAL_ERROR', 'Ocurrió un error interno.');
}

export const errorHandler: ErrorRequestHandler = (cause: unknown, _req, res, next) => {
  if (res.headersSent) return next(cause);
  const { status, code, message } = classify(cause);
  res.locals.errorCode = code;
  const response: ApiResponse<never> = {
    error: { code, message },
    requestId: res.locals.requestId,
  };
  res.status(status).json(response);
};
