import { Router } from 'express';
import { authenticateJwt, requireRole } from '../middlewares/authMiddleware.js';
import { atualizarFornecedor, criarFornecedor, listarFornecedores } from '../../services/catalogoService.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { parsePositiveId } from '../../utils/validators.js';

const router = Router();
router.use(authenticateJwt);

router.get('/', asyncHandler(async (req, res) => {
  res.status(200).json(await listarFornecedores(req.query));
}));

router.post('/', requireRole('gerente', 'admin'), asyncHandler(async (req, res) => {
  res.status(201).json(await criarFornecedor(req.body || {}));
}));

router.patch('/:id', requireRole('gerente', 'admin'), asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, 'id');
  res.status(200).json(await atualizarFornecedor(id, req.body || {}));
}));

export default router;
