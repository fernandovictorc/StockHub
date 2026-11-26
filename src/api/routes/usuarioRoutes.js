import { Router } from 'express';
import { authenticateJwt, requireRole } from '../middlewares/authMiddleware.js';
import { atualizarUsuario, criarUsuario, listarUsuarios } from '../../services/usuarioService.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { parsePositiveId } from '../../utils/validators.js';

const router = Router();

router.use(authenticateJwt, requireRole('admin'));

router.get('/', asyncHandler(async (_req, res) => {
  res.status(200).json(await listarUsuarios());
}));

router.post('/', asyncHandler(async (req, res) => {
  const created = await criarUsuario(req.body || {}, req.user.id);
  res.status(201).json(created);
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const id = parsePositiveId(req.params.id, 'id');
  const updated = await atualizarUsuario(id, req.body || {}, req.user.id);
  res.status(200).json(updated);
}));

export default router;
