import { Router } from 'express';
import { authenticateJwt, requireRole } from '../middlewares/authMiddleware.js';
import { atualizarCategoria, criarCategoria, listarCategorias } from '../../services/catalogoService.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { parsePositiveId } from '../../utils/validators.js';

const router = Router();
router.use(authenticateJwt);

router.get('/', asyncHandler(async (req, res) => {
  res.status(200).json(await listarCategorias(req.query));
}));

router.post('/', requireRole('gerente', 'admin'), asyncHandler(async (req, res) => {
  res.status(201).json(await criarCategoria(req.body || {}));
}));

router.patch('/:id', requireRole('gerente', 'admin'), asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, 'id');
  res.status(200).json(await atualizarCategoria(id, req.body || {}));
}));

export default router;
