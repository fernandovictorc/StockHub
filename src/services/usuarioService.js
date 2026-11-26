import bcrypt from 'bcryptjs';
import {
  createUser,
  findByEmailWithPassword,
  findUserById,
  listUsers,
  updateUser
} from '../repositories/usuarioRepository.js';
import { registrarAuditoria } from './auditoriaService.js';
import { conflict, notFound, unprocessable } from '../utils/errors.js';
import { requireEmail, requireNonEmptyString } from '../utils/validators.js';

const VALID_ROLES = new Set(['operador', 'gerente', 'admin']);

export async function listarUsuarios() {
  return { itens: await listUsers() };
}

export async function criarUsuario({ nome, email, senha, papel }, atorId) {
  const cleanName = requireNonEmptyString(nome, 'nome', 2);
  const cleanEmail = requireEmail(email);
  const cleanPassword = requireNonEmptyString(senha, 'senha', 6);
  if (!VALID_ROLES.has(papel)) {
    throw unprocessable('VALIDACAO_INVALIDA', 'Papel deve ser operador, gerente ou admin.');
  }

  const existing = await findByEmailWithPassword(cleanEmail);
  if (existing) {
    throw conflict('EMAIL_DUPLICADO', 'Já existe uma conta cadastrada com este e-mail.');
  }

  const senhaHash = await bcrypt.hash(cleanPassword, 10);
  const created = await createUser({ nome: cleanName, email: cleanEmail, senhaHash, papel });

  await registrarAuditoria({
    atorId,
    acao: 'CRIAR_USUARIO',
    recurso: 'usuario',
    recursoId: created.id,
    detalhes: { email: created.email, papel: created.papel }
  });

  return created;
}

export async function atualizarUsuario(id, payload, atorId) {
  const current = await findUserById(id);
  if (!current) {
    throw notFound('USUARIO_NAO_ENCONTRADO', 'Usuário não encontrado.');
  }

  const fields = {};
  if (payload.nome !== undefined) {
    fields.nome = requireNonEmptyString(payload.nome, 'nome', 2);
  }
  if (payload.papel !== undefined) {
    if (!VALID_ROLES.has(payload.papel)) {
      throw unprocessable('VALIDACAO_INVALIDA', 'Papel deve ser operador, gerente ou admin.');
    }
    fields.papel = payload.papel;
  }
  if (payload.ativo !== undefined) {
    if (typeof payload.ativo !== 'boolean') {
      throw unprocessable('VALIDACAO_INVALIDA', 'O campo "ativo" deve ser booleano.');
    }
    fields.ativo = payload.ativo;
  }
  if (payload.senha !== undefined) {
    const cleanPassword = requireNonEmptyString(payload.senha, 'senha', 6);
    fields.senha_hash = await bcrypt.hash(cleanPassword, 10);
  }

  if (Object.keys(fields).length === 0) {
    throw unprocessable('VALIDACAO_INVALIDA', 'Informe ao menos um campo para atualização.');
  }

  const updated = await updateUser(id, fields);
  await registrarAuditoria({
    atorId,
    acao: 'ATUALIZAR_USUARIO',
    recurso: 'usuario',
    recursoId: updated.id,
    detalhes: { papel: updated.papel, ativo: updated.ativo, alterouSenha: Boolean(fields.senha_hash) }
  });

  return updated;
}
