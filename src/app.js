import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { requestLogger } from './api/middlewares/requestLogger.js';
import { errorHandler, notFoundHandler } from './api/middlewares/errorHandler.js';
import healthRoutes from './api/routes/healthRoutes.js';
import authRoutes from './api/routes/authRoutes.js';
import usuarioRoutes from './api/routes/usuarioRoutes.js';
import categoriaRoutes from './api/routes/categoriaRoutes.js';
import fornecedorRoutes from './api/routes/fornecedorRoutes.js';
import produtoRoutes from './api/routes/produtoRoutes.js';
import movimentacaoRoutes from './api/routes/movimentacaoRoutes.js';
import alertaRoutes from './api/routes/alertaRoutes.js';
import pedidoRoutes from './api/routes/pedidoRoutes.js';
import webhookRoutes from './api/routes/webhookRoutes.js';
import notificacaoRoutes from './api/routes/notificacaoRoutes.js';
import relatorioRoutes from './api/routes/relatorioRoutes.js';
import auditoriaRoutes from './api/routes/auditoriaRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Constrói e configura a aplicação Express sem abrir a porta HTTP.
 */
export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));
  app.use(requestLogger);

  const publicDir = path.resolve(__dirname, '../public');
  app.use(express.static(publicDir));

  app.use('/api/v1/health', healthRoutes);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/usuarios', usuarioRoutes);
  app.use('/api/v1/categorias', categoriaRoutes);
  app.use('/api/v1/fornecedores', fornecedorRoutes);
  app.use('/api/v1/produtos', produtoRoutes);
  app.use('/api/v1/movimentacoes', movimentacaoRoutes);
  app.use('/api/v1/alertas', alertaRoutes);
  app.use('/api/v1/pedidos', pedidoRoutes);
  app.use('/api/v1/integracoes', webhookRoutes);
  app.use('/api/v1/notificacoes', notificacaoRoutes);
  app.use('/api/v1/relatorios', relatorioRoutes);
  app.use('/api/v1/auditoria', auditoriaRoutes);

  app.use('/api', notFoundHandler);
  app.use(errorHandler);

  return app;
}
