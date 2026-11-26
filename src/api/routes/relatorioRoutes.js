import { Router } from 'express';
import { authenticateJwt, requireRole } from '../middlewares/authMiddleware.js';
import { obterResumo } from '../../services/alertaIndicadorService.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();
router.use(authenticateJwt, requireRole('gerente', 'admin'));

router.get('/resumo', asyncHandler(async (_req, res) => {
  res.status(200).json(await obterResumo());
}));

export default router;
