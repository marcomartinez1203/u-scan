import type { RequestHandler } from 'express';
import type { ZodType } from 'zod';
import { ApiError } from '../errors/api-error.js';

export function validateRequest(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse({ params: req.params, query: req.query, body: req.body });
    if (!result.success)
      return next(
        new ApiError(400, 'INVALID_REQUEST', 'Revisa los parámetros y el cuerpo de la solicitud.'),
      );
    res.locals.input = result.data;
    next();
  };
}
