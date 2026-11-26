import { Router } from 'express';
import { authenticateJwt } from '../middlewares/authMiddleware.js';
import { listarMovimentacoes, registrarMovimentacao } from '../../services/movimentacaoService.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();
router.use(authenticateJwt);

router.get('/', asyncHandler(async (req, res) => {
  res.status(200).json(await listarMovimentacoes(req.query, req.user));
}));

router.post('/', asyncHandler(async (req, res) => {
  const created = await registrarMovimentacao(req.body || {}, req.user);
  res.status(201).json(created);
}));

export default router;
