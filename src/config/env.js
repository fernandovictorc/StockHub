import dotenv from 'dotenv';

dotenv.config({ quiet: true });

/**
 * Lê e consolida configurações de ambiente sem expor segredos no código.
 * @returns {object} Objeto de configuração da aplicação.
 */
export function getEnvConfig() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const port = Number.parseInt(process.env.PORT || '3000', 10);
  const databaseUrl = process.env.DATABASE_URL || '';
  let databaseSsl;
  if (process.env.DATABASE_SSL === 'true') {
    databaseSsl = true;
  } else if (process.env.DATABASE_SSL === 'false') {
    databaseSsl = false;
  } else {
    databaseSsl = databaseUrl.includes('sslmode=require') || databaseUrl.includes('.render.com');
  }
  const jwtSecret = process.env.JWT_SECRET || '';
  const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '8h';
  const webhookSecret = process.env.WEBHOOK_SECRET || '';

  return {
    nodeEnv,
    port: Number.isNaN(port) ? 3000 : port,
    databaseUrl,
    databaseSsl,
    jwtSecret,
    jwtExpiresIn,
    webhookSecret
  };
}

/**
 * Garante que todas as variáveis críticas estejam configuradas antes de iniciar o servidor.
 */
export function validateRequiredEnv() {
  const cfg = getEnvConfig();
  const missing = [];
  if (!cfg.databaseUrl) missing.push('DATABASE_URL');
  if (!cfg.jwtSecret) missing.push('JWT_SECRET');
  if (!cfg.webhookSecret) missing.push('WEBHOOK_SECRET');

  if (missing.length > 0) {
    throw new Error(`Variáveis de ambiente obrigatórias ausentes: ${missing.join(', ')}`);
  }
  return cfg;
}
