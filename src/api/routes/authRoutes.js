import { Router } from 'express';
import { authenticateJwt } from '../middlewares/authMiddleware.js';
import { getMe, login } from '../../services/authService.js';
import { asyncHandler } from '../../utils/asyncHandler.js';

const router = Router();

router.post('/login', asyncHandler(async (req, res) => {
  const result = await login(req.body || {});
  res.status(200).json(result);
}));

router.get('/me', authenticateJwt, asyncHandler(async (req, res) => {
  const user = await getMe(req.user.id);
  res.status(200).json(user);
}));

export default router;
