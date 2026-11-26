import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getEnvConfig } from '../config/env.js';
import { findByEmailWithPassword, findUserById } from '../repositories/usuarioRepository.js';
import { unauthorized } from '../utils/errors.js';
import { requireEmail, requireNonEmptyString } from '../utils/validators.js';

/**
 * Autentica um usuário ativo e emite token JWT stateless.
 */
export async function login({ email, senha }) {
  const normalizedEmail = requireEmail(email);
  const plainPassword = requireNonEmptyString(senha, 'senha', 1);

  const user = await findByEmailWithPassword(normalizedEmail);
  if (!user || !user.ativo) {
    throw unauthorized('CREDENCIAIS_INVALIDAS', 'E-mail ou senha inválidos.');
  }

  const validPassword = await bcrypt.compare(plainPassword, user.senhaHash);
  if (!validPassword) {
    throw unauthorized('CREDENCIAIS_INVALIDAS', 'E-mail ou senha inválidos.');
  }

  const { jwtSecret, jwtExpiresIn } = getEnvConfig();
  const token = jwt.sign(
    { sub: user.id, nome: user.nome, email: user.email, papel: user.papel },
    jwtSecret,
    { expiresIn: jwtExpiresIn }
  );

  return {
    token,
    usuario: {
      id: user.id,
      nome: user.nome,
      email: user.email,
      papel: user.papel
    }
  };
}

/**
 * Retorna os dados atualizados do usuário autenticado.
 */
export async function getMe(userId) {
  const user = await findUserById(userId);
  if (!user || !user.ativo) {
    throw unauthorized('TOKEN_INVALIDO', 'Sessão inválida ou usuário inativo.');
  }
  return user;
}
