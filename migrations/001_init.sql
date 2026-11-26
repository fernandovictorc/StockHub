-- StockHub — Migração Inicial (Apêndice A)

CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  email TEXT NOT NULL,
  senha_hash TEXT NOT NULL,
  papel TEXT NOT NULL CHECK (papel IN ('operador', 'gerente', 'admin')),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_usuarios_email_lower ON usuarios (LOWER(email));

CREATE TABLE IF NOT EXISTS categorias (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_categorias_nome_lower ON categorias (LOWER(nome));

CREATE TABLE IF NOT EXISTS fornecedores (
  id SERIAL PRIMARY KEY,
  nome TEXT NOT NULL,
  documento TEXT NOT NULL DEFAULT '',
  email_contato TEXT NOT NULL DEFAULT '',
  telefone TEXT NOT NULL DEFAULT '',
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS produtos (
  id SERIAL PRIMARY KEY,
  sku TEXT NOT NULL,
  nome TEXT NOT NULL,
  descricao TEXT NOT NULL DEFAULT '',
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  fornecedor_id INTEGER REFERENCES fornecedores(id),
  preco_custo NUMERIC(12, 2) NOT NULL CHECK (preco_custo >= 0),
  preco_venda NUMERIC(12, 2) NOT NULL CHECK (preco_venda >= 0),
  estoque_atual INTEGER NOT NULL DEFAULT 0 CHECK (estoque_atual >= 0),
  estoque_minimo INTEGER NOT NULL DEFAULT 0 CHECK (estoque_minimo >= 0),
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_produtos_sku_upper ON produtos (UPPER(sku));
CREATE INDEX IF NOT EXISTS idx_produtos_categoria_id ON produtos (categoria_id);
CREATE INDEX IF NOT EXISTS idx_produtos_ativo ON produtos (ativo);

CREATE TABLE IF NOT EXISTS pedidos_reposicao (
  id SERIAL PRIMARY KEY,
  codigo_ref TEXT NOT NULL UNIQUE,
  fornecedor_id INTEGER NOT NULL REFERENCES fornecedores(id),
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  status TEXT NOT NULL CHECK (status IN ('pendente', 'enviado', 'recebido', 'cancelado')),
  valor_total NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (valor_total >= 0),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  atualizado_em TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recebido_em TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_pedidos_status ON pedidos_reposicao (status);
CREATE INDEX IF NOT EXISTS idx_pedidos_fornecedor_id ON pedidos_reposicao (fornecedor_id);

CREATE TABLE IF NOT EXISTS itens_pedido_reposicao (
  id SERIAL PRIMARY KEY,
  pedido_id INTEGER NOT NULL REFERENCES pedidos_reposicao(id) ON DELETE CASCADE,
  produto_id INTEGER NOT NULL REFERENCES produtos(id),
  quantidade INTEGER NOT NULL CHECK (quantidade > 0),
  custo_unitario NUMERIC(12, 2) NOT NULL CHECK (custo_unitario >= 0),
  UNIQUE (pedido_id, produto_id)
);

CREATE TABLE IF NOT EXISTS movimentacoes_estoque (
  id SERIAL PRIMARY KEY,
  produto_id INTEGER NOT NULL REFERENCES produtos(id),
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('entrada', 'saida', 'ajuste')),
  quantidade INTEGER NOT NULL CHECK (quantidade <> 0),
  saldo_anterior INTEGER NOT NULL CHECK (saldo_anterior >= 0),
  saldo_atual INTEGER NOT NULL CHECK (saldo_atual >= 0),
  motivo TEXT NOT NULL DEFAULT '',
  pedido_id INTEGER REFERENCES pedidos_reposicao(id),
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_movimentacoes_produto_id ON movimentacoes_estoque (produto_id);
CREATE INDEX IF NOT EXISTS idx_movimentacoes_usuario_id ON movimentacoes_estoque (usuario_id);
CREATE INDEX IF NOT EXISTS idx_movimentacoes_criado_em ON movimentacoes_estoque (criado_em DESC);

CREATE TABLE IF NOT EXISTS eventos_webhook (
  id SERIAL PRIMARY KEY,
  evento_ref TEXT NOT NULL UNIQUE,
  pedido_id INTEGER NOT NULL REFERENCES pedidos_reposicao(id),
  status_recebido TEXT NOT NULL,
  payload_resumo JSONB NOT NULL DEFAULT '{}'::jsonb,
  processado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notificacoes_simuladas (
  id SERIAL PRIMARY KEY,
  tipo TEXT NOT NULL,
  destinatario TEXT NOT NULL,
  assunto TEXT NOT NULL,
  mensagem TEXT NOT NULL,
  recurso_tipo TEXT,
  recurso_id INTEGER,
  status_envio TEXT NOT NULL DEFAULT 'simulado',
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS eventos_auditoria (
  id SERIAL PRIMARY KEY,
  ator_id INTEGER REFERENCES usuarios(id),
  acao TEXT NOT NULL,
  recurso TEXT NOT NULL,
  recurso_id INTEGER,
  detalhes_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auditoria_recurso_data ON eventos_auditoria (recurso, criado_em DESC);
