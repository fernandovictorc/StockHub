import { Router } from 'express';
import { authenticateJwt, requireRole } from '../middlewares/authMiddleware.js';
import { atualizarProduto, criarProduto, detalharProduto, listarProdutos } from '../../services/catalogoService.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { parsePositiveId } from '../../utils/validators.js';

const router = Router();
router.use(authenticateJwt);

router.get('/', asyncHandler(async (req, res) => {
  res.status(200).json(await listarProdutos(req.query));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, 'id');
  res.status(200).json(await detalharProduto(id));
}));

router.post('/', requireRole('gerente', 'admin'), asyncHandler(async (req, res) => {
  res.status(201).json(await criarProduto(req.body || {}));
}));

router.patch('/:id', requireRole('gerente', 'admin'), asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, 'id');
  res.status(200).json(await atualizarProduto(id, req.body || {}, req.user.id));
}));

export default router;
