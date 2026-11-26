import { logger } from '../utils/logger.js';

/**
 * Adaptador simulado de envio de pedido a fornecedor externo (ADR-003).
 */
export async function enviarPedidoParaFornecedor(pedido) {
  logger.info('simulated_supplier_order_sent', {
    module: 'fornecedorAdapter',
    codigoRef: pedido.codigoRef,
    fornecedorId: pedido.fornecedorId,
    itensCount: pedido.itens?.length || 0
  });
  return { enviado: true, modo: 'simulado' };
}
