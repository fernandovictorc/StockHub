import { AppError } from '../../utils/errors.js';
import { logger } from '../../utils/logger.js';

/**
 * Responde 404 padronizado para endpoints desconhecidos da API.
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'ROTA_NAO_ENCONTRADA',
      message: `Rota não encontrada: ${req.method} ${req.originalUrl}`
    }
  });
}

/**
 * Tratador global de erros da API /api/v1.
 */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: {
        code: 'JSON_INVALIDO',
        message: 'Corpo da requisição não contém JSON válido.'
      }
    });
  }

  if (err instanceof AppError) {
    const payload = {
      error: {
        code: err.code,
        message: err.message
      }
    };
    if (err.details !== undefined) {
      payload.error.details = err.details;
    }
    return res.status(err.statusCode).json(payload);
  }

  if (err?.code === '23505') {
    return res.status(409).json({
      error: {
        code: 'CONFLITO_DADOS',
        message: 'Já existe um registro com este valor único.'
      }
    });
  }

  logger.error('unhandled_error', {
    requestId: req.requestId,
    module: 'errorHandler',
    errorName: err?.name || 'Error',
    errorMessage: err?.message || 'Erro interno inesperado'
  });

  return res.status(500).json({
    error: {
      code: 'ERRO_INTERNO',
      message: 'Erro interno do servidor.'
    }
  });
}
