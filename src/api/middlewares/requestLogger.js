import crypto from 'node:crypto';
import { logger } from '../../utils/logger.js';

/**
 * Associa um requestId único a cada requisição HTTP e registra métricas estruturadas.
 */
export function requestLogger(req, res, next) {
  const requestId = req.headers['x-request-id'] || crypto.randomUUID();
  const start = process.hrtime.bigint();
  req.requestId = String(requestId);
  res.setHeader('X-Request-Id', req.requestId);

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1_000_000;
    logger.info('http_request', {
      requestId: req.requestId,
      module: 'http',
      method: req.method,
      path: req.originalUrl,
      statusCode: res.statusCode,
      durationMs: Number(durationMs.toFixed(2))
    });
  });

  next();
}
