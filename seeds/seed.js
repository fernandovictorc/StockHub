import path from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';
import { closePool, query, withTransaction } from '../src/config/database.js';
import { logger } from '../src/utils/logger.js';

const __filename = fileURLToPath(import.meta.url);

/**
 * Popula dados sintéticos iniciais para demonstração acadêmica de forma idempotente.
 */
export async function runSeed({ queryFn = query, transactionFn = withTransaction } = {}) {
  const existingUsers = await queryFn('SELECT COUNT(*)::int AS total FROM usuarios');
  if (existingUsers.rows[0].total > 0) {
    logger.info('seed_skipped_already_populated', { module: 'seed' });
    return { seeded: false };
  }

  const demoPassword = process.env.SEED_DEMO_PASSWORD || 'Demo@123';
  const demoPasswordHash = await bcrypt.hash(demoPassword, 10);

  await transactionFn(async (client) => {
    const usersRes = await client.query(
      `INSERT INTO usuarios (nome, email, senha_hash, papel, ativo)
       VALUES
         ('Administrador Demo', 'admin@stockhub.local', $1, 'admin', TRUE),
         ('Gerente Demo', 'gerente@stockhub.local', $1, 'gerente', TRUE),
         ('Operador Demo', 'operador@stockhub.local', $1, 'operador', TRUE)
       RETURNING id, email`,
      [demoPasswordHash]
    );
    const adminId = usersRes.rows[0].id;
    const gerenteId = usersRes.rows[1].id;
    const operadorId = usersRes.rows[2].id;

    const catRes = await client.query(
      `INSERT INTO categorias (nome, descricao)
       VALUES
         ('Mercearia', 'Alimentos secos e itens de despensa'),
         ('Bebidas', 'Águas, sucos, cafés e refrigerantes'),
         ('Limpeza e Higiene', 'Produtos de limpeza doméstica')
       RETURNING id, nome`
    );
    const [catMercearia, catBebidas, catLimpeza] = catRes.rows.map((r) => r.id);

    const fornRes = await client.query(
      `INSERT INTO fornecedores (nome, documento, email_contato, telefone)
       VALUES
         ('Distribuidora Alfa Ltda', '00.111.222/0001-01', 'pedidos@alfa.exemplo', '(11) 3000-1001'),
         ('Atacado Beta Comércio', '00.333.444/0001-02', 'vendas@beta.exemplo', '(11) 3000-2002')
       RETURNING id`
    );
    const [fornAlfa, fornBeta] = fornRes.rows.map((r) => r.id);

    const prodRes = await client.query(
      `INSERT INTO produtos (sku, nome, descricao, categoria_id, fornecedor_id, preco_custo, preco_venda, estoque_atual, estoque_minimo)
       VALUES
         ('CAF-500G', 'Café Torrado e Moído 500g', 'Pacote tradicional a vácuo', $1, $4, 12.50, 19.90, 6, 10),
         ('ACU-1KG', 'Açúcar Cristal 1kg', 'Pacote 1kg refinado', $1, $4, 3.80, 5.90, 0, 8),
         ('ARR-5KG', 'Arroz Branco Tipo 1 5kg', 'Fardo selecionado 5kg', $1, $4, 19.00, 28.50, 35, 10),
         ('AGU-500ML', 'Água Mineral Sem Gás 500ml', 'Garrafa individual', $2, $5, 1.10, 2.50, 48, 12),
         ('SUC-1L', 'Suco Integral Uva 1L', 'Garrafa de vidro 1L', $2, $5, 7.90, 13.90, 18, 6),
         ('DET-500ML', 'Detergente Neutro 500ml', 'Frasco biodegradável', $3, $5, 1.85, 3.40, 25, 8)
       RETURNING id, sku, estoque_atual, preco_custo`,
      [catMercearia, catBebidas, catLimpeza, fornAlfa, fornBeta]
    );

    const [pCafe, pAcucar, pArroz] = prodRes.rows;

    await client.query(
      `INSERT INTO movimentacoes_estoque (produto_id, usuario_id, tipo, quantidade, saldo_anterior, saldo_atual, motivo)
       VALUES
         ($1, $3, 'entrada', 10, 0, 10, 'Carga inicial de demonstração'),
         ($1, $4, 'saida', 4, 10, 6, 'Venda balcão inicial'),
         ($2, $3, 'entrada', 35, 0, 35, 'Carga inicial de demonstração')`,
      [pCafe.id, pArroz.id, gerenteId, operadorId]
    );

    const pedidoRes = await client.query(
      `INSERT INTO pedidos_reposicao (codigo_ref, fornecedor_id, usuario_id, status, valor_total)
       VALUES ('PED-DEMO-0001', $1, $2, 'enviado', 213.00)
       RETURNING id`,
      [fornAlfa, gerenteId]
    );
    const pedidoId = pedidoRes.rows[0].id;

    await client.query(
      `INSERT INTO itens_pedido_reposicao (pedido_id, produto_id, quantidade, custo_unitario)
       VALUES
         ($1, $2, 12, 12.50),
         ($1, $3, 15, 4.20)`,
      [pedidoId, pCafe.id, pAcucar.id]
    );

    await client.query(
      `INSERT INTO notificacoes_simuladas (tipo, destinatario, assunto, mensagem, recurso_tipo, recurso_id)
       VALUES
         ('estoque_minimo', 'gerente@stockhub.local', 'Alerta de estoque crítico: ACU-1KG', 'Produto Açúcar Cristal 1kg encontra-se zerado (mínimo: 8).', 'produto', $1)`,
      [pAcucar.id]
    );

    await client.query(
      `INSERT INTO eventos_auditoria (ator_id, acao, recurso, recurso_id, detalhes_json)
       VALUES
         ($1, 'SEED_INICIAL', 'sistema', NULL, '{"ambiente":"demonstracao"}'::jsonb)`,
      [adminId]
    );
  });

  logger.info('seed_completed', { module: 'seed' });
  return { seeded: true };
}

const isDirectExecution = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectExecution) {
  runSeed()
    .then(async (res) => {
      logger.info('seed_finished', { module: 'seed', ...res });
      await closePool();
    })
    .catch(async (error) => {
      logger.error('seed_failed', { module: 'seed', errorMessage: error.message });
      await closePool();
      process.exit(1);
    });
}
