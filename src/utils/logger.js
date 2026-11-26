const SENSITIVE_KEY_PATTERN = /(senha|password|token|secret|authorization|hash)/i;

/**
 * Remove ou mascara campos sensíveis antes de emitir logs estruturados (RNF02).
 * @param {any} value Valor arbitrário para sanitização.
 */
export function sanitizeForLog(value) {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(sanitizeForLog);
  if (typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      clean[key] = SENSITIVE_KEY_PATTERN.test(key) ? '[REDACTED]' : sanitizeForLog(val);
    }
    return clean;
  }
  return value;
}

function writeLog(level, message, meta = {}) {
  if (process.env.NODE_ENV === 'test' && process.env.LOG_IN_TEST !== 'true') {
    return;
  }
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...sanitizeForLog(meta)
  };
  const line = JSON.stringify(entry);
  if (level === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  info: (message, meta) => writeLog('info', message, meta),
  warn: (message, meta) => writeLog('warn', message, meta),
  error: (message, meta) => writeLog('error', message, meta)
};
