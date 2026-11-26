import { Router } from 'express';
import { authenticateJwt, requireRole } from '../middlewares/authMiddleware.js';
import { atualizarStatusPedido, criarPedido, detalharPedido, listarPedidos } from '../../services/pedidoService.js';
import { receberPedidoManual } from '../../services/recebimentoService.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { parsePositiveId } from '../../utils/validators.js';

const router = Router();
router.use(authenticateJwt, requireRole('gerente', 'admin'));

router.get('/', asyncHandler(async (_req, res) => {
  res.status(200).json(await listarPedidos());
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, 'id');
  res.status(200).json(await detalharPedido(id));
}));

router.post('/', asyncHandler(async (req, res) => {
  res.status(201).json(await criarPedido(req.body || {}, req.user.id));
}));

router.patch('/:id/status', asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, 'id');
  res.status(200).json(await atualizarStatusPedido(id, req.body || {}));
}));

router.post('/:id/receber', asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, 'id');
  res.status(200).json(await receberPedidoManual(id, req.user.id));
}));

export default router;
