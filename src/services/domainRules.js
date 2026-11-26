import { conflict, unprocessable } from '../utils/errors.js';

const ALLOWED_ORDER_TRANSITIONS = {
  pendente: new Set(['enviado', 'cancelado']),
  enviado: new Set(['cancelado']),
  recebido: new Set(),
  cancelado: new Set()
};

/**
 * Classifica o status de estoque do produto conforme RN06.
 */
export function calcularStatusEstoque(estoqueAtual, estoqueMinimo) {
  if (estoqueAtual === 0) return 'zerado';
  if (estoqueAtual <= estoqueMinimo) return 'baixo';
  return 'normal';
}

/**
 * Calcula variação e novo saldo de uma movimentação respeitando RN03 e RN05.
 */
export function calcularNovoSaldo({ tipo, quantidade, saldoAnterior, motivo }) {
  if (!['entrada', 'saida', 'ajuste'].includes(tipo)) {
    throw unprocessable('VALIDACAO_INVALIDA', 'Tipo de movimentação inválido. Use entrada, saida ou ajuste.');
  }

  let delta;
  if (tipo === 'entrada') {
    if (!Number.isInteger(quantidade) || quantidade <= 0) {
      throw unprocessable('VALIDACAO_INVALIDA', 'Entradas exigem quantidade inteira positiva.');
    }
    delta = quantidade;
  } else if (tipo === 'saida') {
    if (!Number.isInteger(quantidade) || quantidade <= 0) {
      throw unprocessable('VALIDACAO_INVALIDA', 'Saídas exigem quantidade inteira positiva.');
    }
    delta = -quantidade;
  } else {
    if (!Number.isInteger(quantidade) || quantidade === 0) {
      throw unprocessable('VALIDACAO_INVALIDA', 'Ajustes exigem quantidade inteira diferente de zero.');
    }
    if (typeof motivo !== 'string' || motivo.trim().length < 3) {
      throw unprocessable('MOTIVO_OBRIGATORIO', 'Ajustes manuais exigem motivo com pelo menos 3 caracteres.');
    }
    delta = quantidade;
  }

  const saldoAtual = saldoAnterior + delta;
  if (saldoAtual < 0) {
    throw conflict('SALDO_INSUFICIENTE', 'Saldo insuficiente para executar a movimentação solicitada.');
  }

  return { delta, saldoAtual };
}

/**
 * Valida transição de status de pedido de reposição conforme RN07.
 */
export function validarTransicaoPedido(statusAtual, novoStatus) {
  const allowed = ALLOWED_ORDER_TRANSITIONS[statusAtual];
  if (!allowed || !allowed.has(novoStatus)) {
    throw conflict('TRANSICAO_INVALIDA', `Transição de status "${statusAtual}" para "${novoStatus}" não é permitida.`);
  }
}
