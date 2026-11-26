import { Router } from 'express';
import { authenticateJwt, requireRole } from '../middlewares/authMiddleware.js';
import { listarAuditoria } from '../../services/auditoriaService.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();
router.use(authenticateJwt, requireRole('admin'));

router.get('/', asyncHandler(async (req, res) => {
  const limit = Math.min(Math.max(Number.parseInt(req.query.limit || '50', 10) || 50, 1), 100);
  const offset = Math.max(Number.parseInt(req.query.offset || '0', 10) || 0, 0);
  res.status(200).json(
    await listarAuditoria({
      recurso: req.query.recurso || undefined,
      acao: req.query.acao || undefined,
      limit,
      offset
    })
  );
}));

export default router;
