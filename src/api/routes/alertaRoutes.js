import { Router } from 'express';
import { authenticateJwt } from '../middlewares/authMiddleware.js';
import { listarAlertas } from '../../services/alertaIndicadorService.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();
router.use(authenticateJwt);

router.get('/', asyncHandler(async (_req, res) => {
  res.status(200).json(await listarAlertas());
}));

export default router;
