import { Router } from 'express';
import { authenticateJwt, requireRole } from '../middlewares/authMiddleware.js';
import { listarNotificacoes } from '../../services/notificacaoService.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();
router.use(authenticateJwt, requireRole('gerente', 'admin'));

router.get('/', asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit || '50', 10) || 50, 1), 100);
  res.status(200).json(await listarNotificacoes({ tipo: req.query.tipo, limit }));
}));

export default router;
