import { badRequest, unprocessable } from './errors.js';

/**
 * Valida e converte um identificador inteiro positivo de rota/parâmetro.
 */
export function parsePositiveId(raw, fieldName = 'id') {
  const str = String(raw ?? '').trim();
  if (!/^\d+$/.test(str)) {
    throw badRequest('ID_INVALIDO', `O parâmetro "${fieldName}" deve ser um inteiro positivo.`);
  }
  const num = Number.parseInt(str, 10);
  if (!Number.isSafeInteger(num) || num <= 0) {
    throw badRequest('ID_INVALIDO', `O parâmetro "${fieldName}" deve ser maior que zero.`);
  }
  return num;
}

/**
 * Exige string não vazia após trim e verifica tamanho mínimo opcional.
 */
export function requireNonEmptyString(value, fieldName, minLength = 1, code = 'VALIDACAO_INVALIDA') {
  if (typeof value !== 'string' || value.trim().length < minLength) {
    throw unprocessable(code, `O campo "${fieldName}" é obrigatório (mínimo ${minLength} caracteres).`);
  }
  return value.trim();
}

/**
 * Valida formato básico de e-mail e normaliza para minúsculas.
 */
export function requireEmail(value) {
  const email = requireNonEmptyString(value, 'email', 5).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw unprocessable('VALIDACAO_INVALIDA', 'Informe um endereço de e-mail válido.');
  }
  return email;
}

/**
 * Valida número finito maior ou igual a zero.
 */
export function parseNonNegativeNumber(value, fieldName) {
  const num = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(num) || num < 0) {
    throw unprocessable('VALIDACAO_INVALIDA', `O campo "${fieldName}" deve ser um número maior ou igual a zero.`);
  }
  return Number(num.toFixed(2));
}

/**
 * Valida inteiro maior ou igual a zero.
 */
export function parseNonNegativeInt(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num < 0) {
    throw unprocessable('VALIDACAO_INVALIDA', `O campo "${fieldName}" deve ser um inteiro maior ou igual a zero.`);
  }
  return num;
}

/**
 * Valida inteiro estritamente positivo (> 0).
 */
export function parsePositiveInt(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) {
    throw unprocessable('VALIDACAO_INVALIDA', `O campo "${fieldName}" deve ser um inteiro positivo.`);
  }
  return num;
}

/**
 * Valida inteiro diferente de zero (aceito em ajustes de estoque).
 */
export function parseNonZeroInt(value, fieldName) {
  const num = Number(value);
  if (!Number.isInteger(num) || num === 0) {
    throw unprocessable('VALIDACAO_INVALIDA', `O campo "${fieldName}" deve ser um inteiro diferente de zero.`);
  }
  return num;
}
