import jwt from 'jsonwebtoken';
import { getEnvConfig } from '../../config/env.js';
import { findUserById } from '../../repositories/usuarioRepository.js';
import { forbidden, unauthorized } from '../../utils/errors.js';

/**
 * Valida token Bearer JWT e garante que o usuário continua ativo no banco.
 */
export async function authenticateJwt(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const [scheme, token] = authHeader.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw unauthorized('TOKEN_INVALIDO', 'Token de autenticação ausente ou malformado.');
    }

    const { jwtSecret } = getEnvConfig();
    let payload;
    try {
      payload = jwt.verify(token, jwtSecret);
    } catch {
      throw unauthorized('TOKEN_INVALIDO', 'Token de autenticação inválido ou expirado.');
    }

    const user = await findUserById(Number(payload.sub));
    if (!user || !user.ativo) {
      throw unauthorized('TOKEN_INVALIDO', 'Conta de usuário inexistente ou inativa.');
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Restringe acesso da rota aos papéis autorizados (RBAC).
 */
export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.papel)) {
      return next(forbidden('ACESSO_NEGADO', 'Você não possui permissão para executar esta operação.'));
    }
    return next();
  };
}
