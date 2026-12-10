import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

export const requestLog: RequestHandler = (req, res, next) => {
  const requestId = randomUUID();
  const start = performance.now();
  res.locals.requestId = requestId;
  res.set({ 'X-Request-Id': requestId, 'Cache-Control': 'no-store' });
  res.on('finish', () => {
    const record = {
      time: new Date().toISOString(),
      requestId,
      method: req.method,
      operation: res.locals.operation ?? 'unmatched',
      status: res.statusCode,
      durationMs: Math.round(performance.now() - start),
      code: res.locals.errorCode,
    };
    const stream = res.statusCode >= 400 ? process.stderr : process.stdout;
    stream.write(JSON.stringify(record) + '\n');
  });
  next();
};
