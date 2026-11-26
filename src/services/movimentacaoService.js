import { executarMovimentacaoAtomica, listMovimentacoes } from '../repositories/movimentacaoRepository.js';
import { notificarEvento } from './notificacaoService.js';
import { forbidden, unprocessable } from '../utils/errors.js';
import { parsePositiveId } from '../utils/validators.js';

export async function registrarMovimentacao(payload, user) {
  const produtoId = parsePositiveId(payload.produtoId, 'produtoId');
  const tipo = payload.tipo;
  const quantidade = Number(payload.quantidade);
  const motivo = typeof payload.motivo === 'string' ? payload.motivo : '';

  if (user.papel === 'operador' && tipo !== 'saida') {
    throw forbidden('ACESSO_NEGADO', 'Operadores só têm permissão para registrar saídas de estoque.');
  }

  const result = await executarMovimentacaoAtomica({
    produtoId,
    usuarioId: user.id,
    tipo,
    quantidade,
    motivo
  });

  if (result.alertaGerado && (tipo === 'saida' || tipo === 'ajuste')) {
    await notificarEvento({
      tipo: 'estoque_minimo',
      destinatario: 'gerente@stockhub.local',
      assunto: `Alerta de estoque ${result.statusEstoque}: ${result.sku}`,
      mensagem: `Produto "${result.produtoNome}" atingiu saldo ${result.saldoAtual} (mínimo configurado: ${result.estoqueMinimo}).`,
      recursoTipo: 'produto',
      recursoId: result.produtoId
    });
  }

  return {
    movimentacaoId: result.movimentacaoId,
    produtoId: result.produtoId,
    tipo: result.tipo,
    quantidade: result.quantidade,
    saldoAnterior: result.saldoAnterior,
    saldoAtual: result.saldoAtual,
    statusEstoque: result.statusEstoque,
    alertaGerado: result.alertaGerado
  };
}

export async function listarMovimentacoes(queryParams, user) {
  const produtoId = queryParams.produtoId ? parsePositiveId(queryParams.produtoId, 'produtoId') : undefined;
  const tipo = queryParams.tipo || undefined;
  if (tipo && !['entrada', 'saida', 'ajuste'].includes(tipo)) {
    throw unprocessable('VALIDACAO_INVALIDA', 'Filtro "tipo" deve ser entrada, saida ou ajuste.');
  }

  const limit = Math.min(Math.max(Number.parseInt(queryParams.limit || '50', 10) || 50, 1), 100);
  const offset = Math.max(Number.parseInt(queryParams.offset || '0', 10) || 0, 0);

  return listMovimentacoes({
    produtoId,
    tipo,
    usuarioId: user.papel === 'operador' ? user.id : undefined,
    dataInicio: queryParams.dataInicio || undefined,
    dataFim: queryParams.dataFim || undefined,
    limit,
    offset
  });
}
